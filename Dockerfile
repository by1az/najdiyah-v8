FROM python:3.12-slim

# Install system dependencies for OpenCV and system health
RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1 \
    libglib2.0-0 \
    libgomp1 \
    curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install Python requirements
COPY backend/requirements-prod.txt /app/requirements.txt
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r /app/requirements.txt

# Create non-root user (required for Hugging Face Spaces & security best practice)
RUN useradd -m -u 1000 appuser && \
    mkdir -p /app/backend/storage/uploads /app/backend/storage/processed /app/backend/storage/reports /data && \
    chown -R appuser:appuser /app /data

# Copy backend codebase
COPY --chown=appuser:appuser backend /app/backend

USER appuser

ENV PYTHONUNBUFFERED=1
ENV PORT=7860
ENV ENVIRONMENT=production
ENV SECRET_KEY=najdiyah-production-heritage-at-turaif-secret-key-32chars-min
ENV STORAGE_DIR=/app/backend/storage
ENV ALLOWED_ORIGINS=https://najdiyah-ksa.netlify.app,http://localhost:3000

WORKDIR /app/backend

EXPOSE 7860

CMD ["python", "run.py"]
