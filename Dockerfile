FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
# Generates + verifies tasks, runs baselines, mutation tests, exports Harbor-style folders, builds the report.
CMD ["python", "-m", "chartcheck", "demo"]
