
from fastapi import APIRouter, UploadFile, File, Depends, HTTPException
from fastapi.responses import JSONResponse
from auth import get_current_user

import os
from datetime import datetime
from typing import Optional, Tuple

import numpy as np
import pandas as pd
import torch
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt

from scipy.signal import medfilt
import mne

from utils.history import save_history
from utils.files import save_upload_file
from models.tinysleepnet_model import TinySleepNetV2

# -------------------------------------------------------------------
# ROUTER & CONFIG
# -------------------------------------------------------------------
router = APIRouter(prefix="/analyze", tags=["Sleep Analysis"])

MODEL_PATH = "models/tinysleepnet_v2_best1.pth"
OUTPUT_DIR = "output"
EPOCH_SECONDS = 30
IDX2STAGE = {0: "W", 1: "N1", 2: "N2", 3: "N3", 4: "REM"}

# Folder where Sleep Cassette hypnogram EDFs live (optional)
SLEEP_CASS_HYPNO_DIR = "/Users/noel/Downloads/Chroo/data/hypno_data"

os.makedirs(OUTPUT_DIR, exist_ok=True)

# -------------------------------------------------------------------
# MODEL LOADING
# -------------------------------------------------------------------
def load_sleep_model() -> Optional[torch.nn.Module]:
    if not os.path.exists(MODEL_PATH):
        print(f"❌ Sleep model not found at {MODEL_PATH}")
        return None
    try:
        ckpt = torch.load(MODEL_PATH, map_location="cpu")
        if isinstance(ckpt, dict) and "model" in ckpt:
            n_classes = int(ckpt.get("classes", 5))
            model = TinySleepNetV2(n_classes=n_classes)
            model.load_state_dict(ckpt["model"])
        else:
            model = TinySleepNetV2(n_classes=5)
            model.load_state_dict(ckpt)
        model.eval()
        print("✅ TinySleepNet model loaded.")
        return model
    except Exception as e:
        print("❌ Failed to load TinySleepNet:", e)
        return None


SLEEP_MODEL = load_sleep_model()

# -------------------------------------------------------------------
# EDF → EPOCHS
# -------------------------------------------------------------------
def read_edf_to_epochs(edf_path: str) -> Tuple[np.ndarray, int, float]:
    """
    Load PSG EDF and convert to 30s epochs with per-epoch z-score.

    Returns:
        epochs: (N, samples_per_epoch)
        fs: sampling frequency
        recording_duration: seconds
    """
    raw = mne.io.read_raw_edf(edf_path, preload=True, verbose=False)

    # Try to pick a standard EEG channel
    for ch in ["EEG Fpz-Cz", "EEG Pz-Oz", "Fpz-Cz", "C3-A2", "C3-M2"]:
        if ch in raw.ch_names:
            raw.pick_channels([ch])
            break
    else:
        raw.pick_channels([raw.ch_names[0]])

    fs = int(raw.info["sfreq"])
    samples_per_epoch = int(fs * EPOCH_SECONDS)
    data = raw.get_data().squeeze()

    n_epochs = len(data) // samples_per_epoch
    if n_epochs == 0:
        raise ValueError("Recording too short for even one 30s epoch.")

    data = data[: n_epochs * samples_per_epoch]
    epochs = data.reshape(n_epochs, samples_per_epoch)

    # Per-epoch standardization
    mu = epochs.mean(axis=1, keepdims=True)
    sd = epochs.std(axis=1, keepdims=True) + 1e-6
    epochs = (epochs - mu) / sd

    recording_duration = n_epochs * EPOCH_SECONDS
    return epochs.astype(np.float32), fs, recording_duration

# -------------------------------------------------------------------
# INFERENCE
# -------------------------------------------------------------------
def predict_epochs(epochs: np.ndarray) -> Tuple[np.ndarray, np.ndarray]:
    """
    Run TinySleepNet on epochs → predicted labels + probabilities.
    epochs: (N, samples)
    """
    model = SLEEP_MODEL
    if model is None:
        raise RuntimeError("Sleep model not loaded")

    preds_list = []
    probs_list = []
    model.eval()

    with torch.no_grad():
        for i in range(0, len(epochs), 64):
            batch = epochs[i : i + 64]
            xb = torch.from_numpy(batch).unsqueeze(1).float()  # (B,1,S)
            out = model(xb)
            soft = torch.softmax(out, dim=1).cpu().numpy()
            preds_list.append(soft.argmax(axis=1))
            probs_list.append(soft)

    preds = np.concatenate(preds_list, axis=0)
    probs = np.concatenate(probs_list, axis=0)
    return preds, probs

# -------------------------------------------------------------------
# METRICS (FULLY DETAILED FOR MAIN SLEEP)
# -------------------------------------------------------------------
def compute_run_lengths(labels: np.ndarray) -> dict:
    """Return dict: stage(int) -> list of run lengths (epochs)."""
    runs = {}
    if len(labels) == 0:
        return runs
    cur = int(labels[0])
    cnt = 1
    for a in labels[1:]:
        a = int(a)
        if a == cur:
            cnt += 1
        else:
            runs.setdefault(cur, []).append(cnt)
            cur = a
            cnt = 1
    runs.setdefault(cur, []).append(cnt)
    return runs


def compute_sleep_metrics(
    preds: np.ndarray,
    epoch_seconds: int = EPOCH_SECONDS,
) -> dict:
    """
    Compute detailed clinical-style metrics from stage labels (0=W,1=N1,2=N2,3=N3,4=REM).
    """
    preds = np.asarray(preds, dtype=int)
    N = len(preds)

    counts = {IDX2STAGE[i]: int(np.sum(preds == i)) for i in IDX2STAGE}
    non_wake = N - counts.get("W", 0)
    total_sleep_minutes = non_wake * epoch_seconds / 60.0
    sleep_eff = (non_wake / N * 100.0) if N > 0 else 0.0

    # Sleep onset latency = first non-W
    sol_idx = np.argmax(preds != 0) if np.any(preds != 0) else None
    sol_minutes = (
        sol_idx * epoch_seconds / 60.0
        if sol_idx is not None and np.any(preds != 0)
        else None
    )

    # Sleep offset latency (last non-W)
    if np.any(preds != 0):
        last_sleep_idx = int(np.max(np.where(preds != 0)[0]))
    else:
        last_sleep_idx = None

    # WASO: wake between sleep onset and offset
    if sol_idx is not None and last_sleep_idx is not None:
        waso_epochs = int(np.sum(preds[sol_idx : last_sleep_idx + 1] == 0))
        waso_minutes = waso_epochs * epoch_seconds / 60.0
    else:
        waso_minutes = None

    # REM latency: first REM after sleep onset
    rem_indices = np.where(preds == 4)[0]
    rem_latency_min = None
    if sol_idx is not None and rem_indices.size > 0:
        after_sol = rem_indices[rem_indices >= sol_idx]
        if after_sol.size:
            rem_latency_min = (after_sol[0] - sol_idx) * epoch_seconds / 60.0

    # Stage percentages
    if N > 0:
        percentages = {k: round(v / N * 100.0, 2) for k, v in counts.items()}
    else:
        percentages = {k: 0.0 for k in counts}

    # Fragmentation index: transitions / total_sleep_minutes
    transitions = int(np.sum(preds[:-1] != preds[1:])) if N > 1 else 0
    if total_sleep_minutes > 0:
        fragmentation = transitions / total_sleep_minutes
    else:
        fragmentation = 0.0

    # Run-length metrics (stage stability)
    runs = compute_run_lengths(preds)
    stage_stability = {}
    for idx, run_list in runs.items():
        name = IDX2STAGE.get(idx, str(idx))
        stage_stability[name] = {
            "mean_duration_epochs": float(np.mean(run_list)),
            "mean_duration_minutes": float(np.mean(run_list) * epoch_seconds / 60.0),
            "count": int(len(run_list)),
        }

    # Crude REM cycle estimate = REM bouts separated by >=3 epochs
    rem_bouts = 0
    last_rem = -999
    for ri in rem_indices:
        if ri - last_rem > 3:
            rem_bouts += 1
        last_rem = ri

    # Composite scores
    scores = {
        "efficiency_score": round(min(100.0, sleep_eff), 2),
        "deep_sleep_score": round(percentages.get("N3", 0.0), 2),
        "rem_sleep_score": round(percentages.get("REM", 0.0), 2),
        "continuity_score": round(max(0.0, 100.0 - fragmentation * 10.0), 2),
        "overall_score": round(
            min(100.0, sleep_eff) * 0.6
            + percentages.get("N3", 0.0) * 0.25
            + percentages.get("REM", 0.0) * 0.15,
            2,
        ),
    }

    return {
        "total_epochs": int(N),
        "total_sleep_minutes": round(float(total_sleep_minutes), 2),
        "sleep_efficiency_%": round(float(sleep_eff), 2),
        "stage_counts": counts,
        "stage_percentages": percentages,
        "sleep_onset_latency_minutes": round(sol_minutes, 2) if sol_minutes is not None else None,
        "waso_minutes": round(waso_minutes, 2) if waso_minutes is not None else None,
        "rem_latency_minutes": round(rem_latency_min, 2) if rem_latency_min is not None else None,
        "transitions": transitions,
        "fragmentation_index": round(fragmentation, 4),
        "stage_stability": stage_stability,
        "estimated_cycles": int(rem_bouts),
        "scores": scores,
    }

# -------------------------------------------------------------------
# MAIN SLEEP WINDOW DETECTION
# -------------------------------------------------------------------
def detect_main_sleep_window(
    labels: np.ndarray,
    epoch_seconds: int = EPOCH_SECONDS,
    min_block_minutes: float = 60.0,
) -> Tuple[int, int, bool]:
    """
    Detect the main consolidated sleep period:
    - All labels >0 are "sleep"
    - Group into blocks of contiguous sleep with gaps < 10 epochs (~5min)
    - Pick the longest block with duration >= min_block_minutes
    - Expand window by 10 epochs on each side (if possible)
    Returns: (start_idx, end_idx, has_window)
    """
    labels = np.asarray(labels, dtype=int)
    N = len(labels)
    if N == 0:
        return 0, 0, False

    sleep_mask = labels > 0
    if not np.any(sleep_mask):
        return 0, 0, False

    segments = []
    in_seg = False
    start = 0
    gap_limit = 10  # epochs

    i = 0
    while i < N:
        if sleep_mask[i] and not in_seg:
            in_seg = True
            start = i
            i += 1
        elif in_seg:
            j = i
            gap = 0
            while j < N:
                if sleep_mask[j]:
                    j += 1
                else:
                    gap += 1
                    if gap > gap_limit:
                        break
                    j += 1
            end = j - 1
            segments.append((start, end))
            in_seg = False
            i = j + 1
        else:
            i += 1

    if not segments:
        idx = np.where(sleep_mask)[0]
        return int(idx[0]), int(idx[-1]), True

    best_seg = max(segments, key=lambda x: x[1] - x[0] + 1)
    start_idx, end_idx = best_seg
    duration_min = (end_idx - start_idx + 1) * epoch_seconds / 60.0

    if duration_min < min_block_minutes:
        idx = np.where(sleep_mask)[0]
        return int(idx[0]), int(idx[-1]), True

    pad = 10
    start_idx = max(0, start_idx - pad)
    end_idx = min(N - 1, end_idx + pad)

    return int(start_idx), int(end_idx), True

# -------------------------------------------------------------------
# HYPNOGRAM HANDLING (OPTIONAL, FOR ACCURACY ONLY)
# -------------------------------------------------------------------
def load_hypnogram_mne(hyp_path: str, n_epochs: int) -> Optional[np.ndarray]:
    """Try to load hypnogram using MNE annotations."""
    try:
        raw_h = mne.io.read_raw_edf(hyp_path, preload=False, verbose=False)
        ann = raw_h.annotations
        labels = np.zeros(n_epochs, dtype=int)

        def map_desc(desc: str) -> Optional[int]:
            d = desc.strip().upper()
            if "SLEEP STAGE" in d:
                if "W" in d:
                    return 0
                elif "1" in d:
                    return 1
                elif "2" in d:
                    return 2
                elif "3" in d or "4" in d:
                    return 3
                elif "R" in d:
                    return 4
                elif "?" in d:
                    return 0
            return None

        for onset, duration, desc in zip(ann.onset, ann.duration, ann.description):
            stage = map_desc(str(desc))
            if stage is None:
                continue
            start_epoch = int(onset // EPOCH_SECONDS)
            end_epoch = int((onset + duration) // EPOCH_SECONDS) + 1
            if end_epoch <= 0 or start_epoch >= n_epochs:
                continue
            start_epoch = max(0, start_epoch)
            end_epoch = min(n_epochs, end_epoch)
            labels[start_epoch:end_epoch] = stage

        if np.sum(labels > 0) == 0:
            print("⚠️ MNE hypnogram has no non-wake stages, ignoring.")
            return None

        print("✅ Loaded hypnogram via MNE")
        return labels
    except Exception as e:
        print(f"⚠️ MNE hypnogram loader failed: {e}")
        return None


def get_hypnogram_labels(
    hyp_path: str,
    n_epochs: int,
) -> Optional[np.ndarray]:
    """Unified hypnogram loader (currently only MNE)."""
    return load_hypnogram_mne(hyp_path, n_epochs)


def auto_match_hypnogram(psg_path: str) -> Optional[str]:
    """
    Sleep Cassette naming:
      PSG : SC4001E0-PSG.edf
      HYPNO: SC4001EC-Hypnogram.edf
    We match on the first 6 chars, e.g. SC4001.
    """
    base = os.path.basename(psg_path)
    if not base.upper().startswith("SC") or len(base) < 6:
        return None

    key = base[:6]
    if not os.path.isdir(SLEEP_CASS_HYPNO_DIR):
        return None

    try:
        for f in os.listdir(SLEEP_CASS_HYPNO_DIR):
            if (
                f.startswith(key)
                and "HYPNOGRAM" in f.upper()
                and f.lower().endswith(".edf")
            ):
                return os.path.join(SLEEP_CASS_HYPNO_DIR, f)
    except Exception as e:
        print(f"⚠️ auto_match_hypnogram error: {e}")
        return None

    return None

# -------------------------------------------------------------------
# PLOTTING (MAIN SLEEP ONLY)
# -------------------------------------------------------------------
def plot_hypnogram(
    labels: np.ndarray,
    out_path: str,
    epoch_seconds: int = EPOCH_SECONDS,
    title_suffix: str = "",
):
    labels = np.asarray(labels, dtype=int)
    n = len(labels)
    t_hours = np.arange(0, n * epoch_seconds, epoch_seconds) / 3600.0

    mapping = {"W": 4, "N1": 3, "N2": 2, "N3": 1, "REM": 0}
    y = [mapping[IDX2STAGE[int(p)]] for p in labels]

    plt.figure(figsize=(12, 3))
    plt.step(t_hours, y, where="post")
    plt.ylim(-0.5, 4.5)
    plt.yticks([0, 1, 2, 3, 4], ["REM", "N3", "N2", "N1", "W"])
    plt.xlabel("Time (hours)")
    plt.title("Hypnogram" + title_suffix)
    plt.grid(axis="x", alpha=0.3)
    plt.tight_layout()
    plt.savefig(out_path, dpi=150)
    plt.close()

# -------------------------------------------------------------------
# ENDPOINT
# -------------------------------------------------------------------
@router.post("/sleep")
async def analyze_sleep(
    file: UploadFile = File(...),
    hypno_file: UploadFile | None = File(None),
    current_user: str = Depends(get_current_user),
):
    """
    Sleep Cassette pipeline (MAIN SLEEP ONLY in response):

    - User uploads PSG EDF (Sleep Cassette SCxxxxE?-PSG.edf).
    - Backend:
      - runs TinySleepNet to get model predictions
      - optionally tries to load matching hypnogram (for accuracy only)
      - detects main consolidated sleep window
      - computes detailed metrics ONLY for that main window
      - returns:
          * main_sleep_metrics (detailed)
          * main_sleep_window (start/end/clock time)
          * hypnogram_image (main window only)
          * per_epoch_csv (main window only)
    """
    if SLEEP_MODEL is None:
        raise HTTPException(status_code=500, detail="Sleep model not loaded on server.")

    # 1) Save PSG EDF
    saved_psg = save_upload_file(current_user, file)

    # 2) EDF → epochs
    try:
        epochs, fs, recording_duration = read_edf_to_epochs(saved_psg)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Error reading EDF: {e}")

    n_epochs = len(epochs)
    print(f"PSG: {saved_psg}, epochs: {n_epochs}, duration: {recording_duration/3600:.2f}h")

    # 3) Model predictions
    model_preds, probs = predict_epochs(epochs)
    model_preds = medfilt(model_preds, kernel_size=5)

    # 4) Optional hypnogram (for accuracy only, not for labels)
    used_hypnogram = False
    hypnogram_source = None
    matched_hypno_path = None
    hyp_labels = None
    saved_hyp = None

    if hypno_file is not None:
        saved_hyp = save_upload_file(current_user, hypno_file)
        labels = get_hypnogram_labels(saved_hyp, n_epochs)
        if labels is not None:
            used_hypnogram = True
            hyp_labels = labels
            hypnogram_source = "user_provided"
            matched_hypno_path = saved_hyp
    else:
        auto_path = auto_match_hypnogram(saved_psg)
        if auto_path:
            labels = get_hypnogram_labels(auto_path, n_epochs)
            if labels is not None:
                used_hypnogram = True
                hyp_labels = labels
                hypnogram_source = "auto_matched"
                matched_hypno_path = auto_path

    # 5) Choose labels for metrics: MAIN SLEEP is always based on MODEL PREDICTIONS
    labels_for_metrics = model_preds

    # 6) Detect main sleep window
    main_start, main_end, has_window = detect_main_sleep_window(labels_for_metrics)
    if not has_window or main_end < main_start:
        # Fallback: use full recording
        main_start, main_end = 0, n_epochs - 1
        has_window = False

    main_labels = labels_for_metrics[main_start : main_end + 1]
    main_metrics = compute_sleep_metrics(main_labels)

    # Optionally attach model accuracy vs hypnogram IN MAIN WINDOW (if hypno available)
    if used_hypnogram and hyp_labels is not None:
        L = min(len(main_labels), len(hyp_labels[main_start : main_end + 1]))
        if L > 0:
            acc_main = float(
                np.mean(
                    model_preds[main_start : main_start + L]
                    == hyp_labels[main_start : main_start + L]
                )
            )
            main_metrics["model_accuracy_vs_hypnogram"] = round(acc_main, 4)

    # 7) Save outputs (main segment hypnogram + CSV)
    ts = datetime.utcnow().isoformat().replace(":", "-")
    base_name = f"sleep_{current_user}_{ts}_main"
    hypno_png = os.path.join(OUTPUT_DIR, f"{base_name}.png")
    csv_path = os.path.join(OUTPUT_DIR, f"{base_name}.csv")

    plot_title = " (main sleep)" if has_window else " (full night)"
    plot_hypnogram(main_labels, hypno_png, epoch_seconds=EPOCH_SECONDS, title_suffix=plot_title)

    epoch_indices = np.arange(main_start, main_end + 1)

    df = pd.DataFrame(
        {
            "epoch_index": epoch_indices,
            "stage_label": main_labels.astype(int),
            "stage_name": [IDX2STAGE.get(int(x), "Unknown") for x in main_labels],
        }
    )
    df.to_csv(csv_path, index=False)

    # 8) Build response (ONLY MAIN SLEEP)
    main_window_info = {
        "start_epoch": int(main_start),
        "end_epoch": int(main_end),
        "has_window": has_window,
        "start_time_minutes": main_start * EPOCH_SECONDS / 60.0,
        "end_time_minutes": (main_end + 1) * EPOCH_SECONDS / 60.0,
    }

    resp_data = {
        "main_sleep_metrics": main_metrics,
        "main_sleep_window": main_window_info,
        "hypnogram_image": "/" + hypno_png,
        "per_epoch_csv": "/" + csv_path,
        "user": current_user,
        "timestamp": datetime.utcnow().isoformat(),
        "used_hypnogram": used_hypnogram,
        "hypnogram_source": hypnogram_source,
        "matched_hypnogram_path": matched_hypno_path,
    }

    # 9) Save history
    file_paths = [saved_psg, hypno_png, csv_path]
    if matched_hypno_path:
        file_paths.append(matched_hypno_path)
    if saved_hyp and saved_hyp != matched_hypno_path:
        file_paths.append(saved_hyp)

    save_history(
        username=current_user,
        file_type="sleep",
        summary=resp_data,
        file_paths=file_paths,
        tags=["tinysleepnet_v2", "sleep-analysis", "main-window"],
    )

    return JSONResponse(content={"status": "success", "data": resp_data})
