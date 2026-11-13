import os
import uvicorn

if __name__ == "__main__":
    default_port = "7860" if os.getenv("SPACE_ID") else "8000"
    port = int(os.getenv("PORT", default_port))
    environment = os.getenv("ENVIRONMENT", "development").lower().strip()
    is_reload = environment != "production"
    uvicorn.run("app.main:app", host="0.0.0.0", port=port, reload=is_reload)


