from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from auth import get_current_user, get_db
import json

router = APIRouter(prefix="/fusion", tags=["Fusion"])

@router.get("")
def fusion_results(current_user: str = Depends(get_current_user)):
    conn = get_db()
    try:
        cur = conn.cursor()
        # Check if table exists
        cur.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='history'")
        if not cur.fetchone():
            return {"status": "success", "fusion_summary": {}}
        
        # Use correct column name: summary_json (not result_json)
        cur.execute("SELECT file_type, summary_json FROM history WHERE username=? ORDER BY created_at DESC", (current_user,))
        rows = cur.fetchall()
        
        # Group by file_type, keep only the latest entry for each type
        results = {}
        for r in rows:
            file_type = r[0]
            if file_type not in results:
                try:
                    results[file_type] = json.loads(r[1]) if r[1] else None
                except json.JSONDecodeError:
                    results[file_type] = None

        return {
            "status": "success",
            "fusion_summary": results
        }
    except Exception as e:
        print(f"Fusion error: {e}")
        return JSONResponse(
            {"status": "error", "message": str(e)},
            status_code=500
        )
    finally:
        conn.close()
