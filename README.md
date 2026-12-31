# CollabNet — Mạng xã hội công ty nội bộ


### Yêu cầu

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) đã cài và đang chạy

### Chuẩn bị file môi trường

Trước khi chạy Docker, cần có `backend/.env` (copy từ `backend/.env.example` và điền AWS S3 + JWT secret).

`docker-compose` tự cấu hình MariaDB, Redis và host DB cho container — **không cần** cài MySQL trên máy.

### Chạy

```bash
docker compose up --build
```

Lần đầu build có thể mất vài phút. Khi thấy log `Server running at http://localhost:8080` là sẵn sàng.

| Dịch vụ   | URL                        |
|-----------|----------------------------|
| Frontend  | http://localhost:5173      |
| Backend   | http://localhost:8080      |

### Tài khoản demo (sau khi seed)

| Email               | Mật khẩu |
|---------------------|----------|
| admin@company.com   | 123456   |
| employee13@company.com   | 123456   |
| employee1@company.com   | 123456   |

### Dừng

```bash
docker compose down
```

Xóa cả dữ liệu DB (chạy lại từ đầu):

```bash
docker compose down -v
```

---

## Chạy local (phát triển)

### Backend

```bash
cd backend
cp .env.example .env   # điền giá trị thật
npm install
npx prisma migrate deploy
npx prisma db seed
npm run dev
```

### Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

---

## Cấu trúc Docker

```
docker-compose.yml      # MariaDB + Redis + ClickHouse + llama.cpp + Backend + Frontend
backend/Dockerfile      # API — tự migrate khi khởi động, chỉ seed khi chưa có dự án nào
frontend/Dockerfile     # Build React + nginx
```

## Chạy mô hình trích xuất công việc

### Bằng Docker

Đặt file `model-q4_k_m-pilot5.gguf` (2,5 GB, xuất từ repo `do-an-ml`) vào thư mục `models/` ở gốc dự án rồi chạy `docker compose up -d --build`. Service `llm` tự nạp mô hình, backend gọi qua mạng nội bộ của Docker và bỏ qua `TASK_EXTRACTION_MODEL_URL` trong `backend/.env`.

### Khi phát triển

Mở một cửa sổ PowerShell riêng tại repo `do-an-ml`:

```powershell
.\tools\llama.cpp\llama-server.exe -m outputs/models/model-q4_k_m-pilot5.gguf -c 4096 -np 1 --spec-type ngram-simple --spec-ngram-simple-size-n 3 --spec-ngram-simple-size-m 5 --port 8081
```

Trong `backend/.env`, đặt `TASK_EXTRACTION_MODEL_URL=http://127.0.0.1:8081` rồi khởi động lại backend.

Để trống `TASK_EXTRACTION_MODEL_URL` thì chức năng trích xuất bị tắt, giao diện ẩn nút "Trích xuất từ biên bản". Bản trên Render để trống biến này.
