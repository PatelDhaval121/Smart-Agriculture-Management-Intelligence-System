# Smart-Agriculture-Management-Intelligence-System

SAMIS — Smart Agriculture Management & Intelligence System

A full-stack MCA major-project starter containing a Django REST API, React frontend,
PostgreSQL-ready configuration, and a baseline crop recommendation module.

> Important: This ZIP is a runnable project foundation, not a finished or validated
> agricultural decision system. Before academic submission or real-world use, add
> authentication/role permissions, validate recommendations with an agriculture
> expert, train/evaluate ML models on documented datasets, and complete testing.

## Technology
- Frontend: React + Vite
- Backend: Django + Django REST Framework
- Database: PostgreSQL (SQLite fallback for quick local setup)
- ML baseline: Python rule-based crop recommendation (replace with trained model)
- Charts: Recharts

## Folder structure
- `backend/` Django API and database models
- `frontend/` React dashboard
- `machine_learning/` baseline crop recommendation module
- `documentation/` project scope, setup, and testing checklist

## 1. Backend setup (Windows PowerShell)
Open terminal in `D:\Project\SAMIS\backend`:

```powershell
py -3.14 -m venv ..\venv
..\venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
Copy-Item .env.example .env
python manage.py makemigrations
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

API: `http://127.0.0.1:8000/api/`
Admin: `http://127.0.0.1:8000/admin/`

SQLite is used until PostgreSQL settings are filled in `.env`.

## 2. PostgreSQL setup
Create a database named `samis_db` in pgAdmin or psql. Update `backend/.env`:

```env
DB_ENGINE=postgres
DB_NAME=samis_db
DB_USER=postgres
DB_PASSWORD=YOUR_POSTGRES_PASSWORD
DB_HOST=localhost
DB_PORT=5432
```

Then install `psycopg[binary]` (already listed in requirements), and run migrations.

## 3. Frontend setup
Open a second terminal in `frontend`:

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

Open the Vite URL shown in the terminal (normally `http://localhost:5173`).

## 4. Sample workflow
1. Open the React dashboard.
2. Add a farmer from the Farmers page.
3. Add a land record from the Land page.
4. Add a crop record from the Crops page.
5. Add income/expense records from Finance.
6. Try the crop recommendation form.

## 5. Current limitations to address
- Authentication and role-based access are not implemented yet.
- Weather and market prices use manual records/demo data; connect reliable APIs.
- Crop recommendation is a transparent baseline, not a trained or agronomically validated ML model.
- Disease detection requires a licensed dataset, training, evaluation, and expert review.
- Add pagination, filtering, audit logs, backups, automated tests, deployment, and security hardening.
