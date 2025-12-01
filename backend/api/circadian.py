# from fastapi import APIRouter, UploadFile, File, Depends
# from auth import get_current_user, get_db
# import pandas as pd
# import os, json, random
# from datetime import datetime
# from utils.history import save_history
# from utils.files import save_upload_file

# router = APIRouter(prefix="/analyze", tags=["Circadian Analysis"])

# @router.post("/circadian")
# def analyze_circadian(file: UploadFile = File(...), current_user: str = Depends(get_current_user)):
#     os.makedirs("output", exist_ok=True)
#     path = f"output/{file.filename}"

#     with open(path, "wb") as f:
#         f.write(file.file.read())

#     df = pd.read_csv(path)

#     result = {
#         "chronotype": random.choice(["Morning", "Intermediate", "Evening"]),
#         "amplitude": round(random.uniform(20, 60), 2),
#         "mesor": round(random.uniform(30, 50), 2),
#     }

#     conn = get_db()
#     conn.execute("INSERT INTO history (username,file_type,result_json,created_at) VALUES (?,?,?,?)",
#                  (current_user, "circadian", json.dumps(result), datetime.now().isoformat()))
#     conn.commit()
#     conn.close()

#     return {"status": "success", "data": result}
# def analyze_circadian(
#     file: UploadFile = File(...),
#     current_user: str = Depends(get_current_user)
# ):

#     # 1) Save uploaded CSV
#     saved_csv = save_upload_file(current_user, file)

#     # 2) Run analysis
#     circadian_summary, circadian_plot_path = run_circadian(saved_csv)

#     # 3) Save history
#     save_history(
#         username=current_user,
#         file_type="circadian",
#         summary=circadian_summary,
#         file_paths=[saved_csv, circadian_plot_path],
#         tags=["cosinor", "circadian"]
#     )

#     return {"status": "success", "data": circadian_summary}
# backend/routers/circadian.py
from fastapi import APIRouter, UploadFile, File, Depends, HTTPException
from auth import get_current_user
import pandas as pd
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import os
from datetime import datetime

from utils.history import save_history
from utils.files import save_upload_file

# ----------------------------------------------------
# Router
# ----------------------------------------------------
router = APIRouter(prefix="/analyze", tags=["Circadian Analysis"])

# ----------------------------------------------------
# Cosinor Model
# ----------------------------------------------------
def cosinor_func(time_min, mesor, amplitude, acrophase_shift):
    period = 1440.0
    omega = 2 * np.pi / period
    return mesor + amplitude * np.cos(omega * (time_min - acrophase_shift))


def fit_cosinor(timestamp_series, activity_series):
    ts = pd.to_datetime(timestamp_series)
    x = ts.dt.hour * 60 + ts.dt.minute + ts.dt.second / 60
    y = np.array(activity_series, dtype=float)

    mesor0 = np.mean(y)
    amplitude0 = (np.max(y) - np.min(y)) / 2
    acro0 = x[np.argmax(y)]

    from scipy.optimize import curve_fit

    popt, pcov = curve_fit(
        cosinor_func,
        x,
        y,
        p0=[mesor0, amplitude0, acro0],
        maxfev=10000
    )

    mesor, amplitude, acrophase_shift = popt
    y_pred = cosinor_func(x, *popt)

    # Calculate additional metrics
    rmse = float(np.sqrt(np.mean((y - y_pred) ** 2)))
    r_squared = 1 - (np.sum((y - y_pred) ** 2) / np.sum((y - np.mean(y)) ** 2))
    
    # Calculate parameter standard errors
    perr = np.sqrt(np.diag(pcov))
    
    # Calculate period strength (relative amplitude)
    relative_amplitude = (amplitude / mesor) * 100 if mesor != 0 else 0
    
    # Calculate bathyphase (time of minimum)
    bathyphase = (acrophase_shift + 720) % 1440  # 12 hours opposite of acrophase
    
    # Convert acrophase to hours:minutes format
    acrophase_hours = int(acrophase_shift // 60)
    acrophase_mins = int(acrophase_shift % 60)
    bathyphase_hours = int(bathyphase // 60)
    bathyphase_mins = int(bathyphase % 60)

    return {
        "mesor": float(mesor),
        "amplitude": float(amplitude),
        "acrophase_shift": float(acrophase_shift),
        "acrophase_time": f"{acrophase_hours:02d}:{acrophase_mins:02d}",
        "bathyphase_shift": float(bathyphase),
        "bathyphase_time": f"{bathyphase_hours:02d}:{bathyphase_mins:02d}",
        "rmse": rmse,
        "r_squared": float(r_squared),
        "relative_amplitude": float(relative_amplitude),
        "mesor_se": float(perr[0]),
        "amplitude_se": float(perr[1]),
        "acrophase_se": float(perr[2]),
        "period_minutes": 1440.0,
        "data_points": int(len(x)),
        "activity_mean": float(np.mean(y)),
        "activity_std": float(np.std(y)),
        "activity_min": float(np.min(y)),
        "activity_max": float(np.max(y)),
    }, x, y, y_pred


# ----------------------------------------------------
# Chronotype classifier
# ----------------------------------------------------
def chronotype_from_acrophase(acrophase_min):
    if acrophase_min < 480:
        return "Morning"
    elif acrophase_min < 960:
        return "Intermediate"
    return "Evening"


# ----------------------------------------------------
# Main circadian analysis function
# ----------------------------------------------------
def run_circadian(csv_path: str):
    df = pd.read_csv(csv_path)

    if not {"timestamp", "activity"}.issubset(df.columns):
        raise ValueError("CSV must contain 'timestamp' and 'activity' columns")

    summary, x, y, y_pred = fit_cosinor(df["timestamp"], df["activity"])
    summary["chronotype"] = chronotype_from_acrophase(summary["acrophase_shift"])
    
    # Add rhythm strength classification
    rel_amp = summary["relative_amplitude"]
    if rel_amp >= 50:
        summary["rhythm_strength"] = "Strong"
    elif rel_amp >= 30:
        summary["rhythm_strength"] = "Moderate"
    elif rel_amp >= 15:
        summary["rhythm_strength"] = "Weak"
    else:
        summary["rhythm_strength"] = "Very Weak"
    
    # Add fit quality classification
    r2 = summary["r_squared"]
    if r2 >= 0.7:
        summary["fit_quality"] = "Excellent"
    elif r2 >= 0.5:
        summary["fit_quality"] = "Good"
    elif r2 >= 0.3:
        summary["fit_quality"] = "Fair"
    else:
        summary["fit_quality"] = "Poor"

    # Generate cosinor curve data for frontend visualization
    # Create smooth curve for 24 hours
    time_range = np.linspace(0, 1440, 288)  # Every 5 minutes
    fitted_curve = cosinor_func(time_range, summary["mesor"], summary["amplitude"], summary["acrophase_shift"])
    
    # Convert to list of dictionaries for JSON
    summary["cosinor_curve"] = [
        {"time": int(t), "hour": t/60, "fitted": float(f)} 
        for t, f in zip(time_range, fitted_curve)
    ]
    
    # Downsample raw data for visualization (max 200 points)
    indices = np.linspace(0, len(x)-1, min(200, len(x)), dtype=int)
    summary["raw_data"] = [
        {"time": int(x[i]), "hour": x[i]/60, "activity": float(y[i]), "fitted": float(y_pred[i])}
        for i in indices
    ]
    
    # Add hourly averages
    hours = (x // 60).astype(int)
    hourly_avg = []
    for h in range(24):
        mask = hours == h
        if np.any(mask):
            hourly_avg.append({
                "hour": h,
                "activity": float(np.mean(y[mask])),
                "count": int(np.sum(mask))
            })
    summary["hourly_averages"] = hourly_avg

    # plot circadian fit
    plot_path = f"output/circadian_fit_{datetime.utcnow().timestamp()}.png"
    os.makedirs("output", exist_ok=True)
    
    fig, axes = plt.subplots(2, 2, figsize=(14, 10))
    
    # Plot 1: Raw data with cosinor fit
    ax1 = axes[0, 0]
    ax1.scatter(x/60, y, alpha=0.3, s=10, label="Activity Data", color='#6366f1')
    ax1.plot(time_range/60, fitted_curve, label="Cosinor Fit", linewidth=2, color='#d4a254')
    ax1.axhline(y=summary["mesor"], color='#10b981', linestyle='--', label=f'Mesor ({summary["mesor"]:.1f})')
    ax1.axvline(x=summary["acrophase_shift"]/60, color='#ef4444', linestyle=':', alpha=0.7, label=f'Acrophase ({summary["acrophase_time"]})')
    ax1.set_xlabel("Time (Hours)")
    ax1.set_ylabel("Activity")
    ax1.set_title("Circadian Rhythm - Cosinor Fit")
    ax1.legend()
    ax1.set_xlim(0, 24)
    ax1.grid(True, alpha=0.3)
    
    # Plot 2: Hourly averages
    ax2 = axes[0, 1]
    hours_plot = [h["hour"] for h in hourly_avg]
    activity_plot = [h["activity"] for h in hourly_avg]
    ax2.bar(hours_plot, activity_plot, color='#8b5cf6', alpha=0.7)
    ax2.plot(time_range/60, fitted_curve, color='#d4a254', linewidth=2)
    ax2.set_xlabel("Hour of Day")
    ax2.set_ylabel("Average Activity")
    ax2.set_title("Hourly Activity Pattern")
    ax2.set_xlim(0, 24)
    ax2.grid(True, alpha=0.3)
    
    # Plot 3: Residuals
    ax3 = axes[1, 0]
    residuals = y - y_pred
    ax3.scatter(x/60, residuals, alpha=0.3, s=10, color='#ec4899')
    ax3.axhline(y=0, color='#d4a254', linestyle='-')
    ax3.set_xlabel("Time (Hours)")
    ax3.set_ylabel("Residuals")
    ax3.set_title(f"Model Residuals (RMSE: {summary['rmse']:.2f})")
    ax3.set_xlim(0, 24)
    ax3.grid(True, alpha=0.3)
    
    # Plot 4: Polar plot
    ax4 = axes[1, 1]
    ax4 = plt.subplot(2, 2, 4, projection='polar')
    theta = np.array(hours_plot) * (2 * np.pi / 24)
    radii = np.array(activity_plot)
    ax4.bar(theta, radii, width=0.25, alpha=0.7, color='#6366f1')
    acrophase_theta = summary["acrophase_shift"] / 1440 * 2 * np.pi
    ax4.annotate('', xy=(acrophase_theta, max(radii)), xytext=(0, 0),
                arrowprops=dict(arrowstyle='->', color='#ef4444', lw=2))
    ax4.set_theta_zero_location('N')
    ax4.set_theta_direction(-1)
    ax4.set_xticks(np.linspace(0, 2*np.pi, 24, endpoint=False))
    ax4.set_xticklabels([f'{i}h' for i in range(24)])
    ax4.set_title("24-Hour Activity Pattern (Polar)")
    
    plt.tight_layout()
    plt.savefig(plot_path, dpi=150, facecolor='#1a1a1a')
    plt.close()

    summary["plot"] = f"/{plot_path}"

    return summary, plot_path


# ----------------------------------------------------
# API Endpoint
# ----------------------------------------------------
@router.post("/circadian")
def analyze_circadian(
    file: UploadFile = File(...),
    current_user: str = Depends(get_current_user)
):
    # 1) Save uploaded CSV
    saved_csv = save_upload_file(current_user, file)

    # 2) Run circadian analysis
    try:
        circadian_summary, circadian_plot_path = run_circadian(saved_csv)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Circadian analysis failed: {e}")

    # 3) Save history entry
    save_history(
        username=current_user,
        file_type="circadian",
        summary=circadian_summary,
        file_paths=[saved_csv, circadian_plot_path],
        tags=["cosinor", "circadian"]
    )

    return {"status": "success", "data": circadian_summary}
