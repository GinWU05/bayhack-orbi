FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir \
    -i https://mirrors.aliyun.com/pypi/simple/ \
    --trusted-host mirrors.aliyun.com \
    -r backend/requirements.txt

COPY index.html ./index.html
COPY backend ./backend
COPY src ./src
COPY content ./content
COPY art ./art
COPY vendor ./vendor
COPY socratic-career-midwife ./socratic-career-midwife
COPY job-intelligence-cn ./job-intelligence-cn

RUN mkdir -p /app/backend/data

EXPOSE 8000

CMD ["uvicorn", "server:app", "--app-dir", "/app/backend", "--host", "0.0.0.0", "--port", "8000", "--workers", "1"]
