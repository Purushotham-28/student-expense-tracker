# Student Expense Tracker

Student Expense Tracker is a modern full-stack web application engineered to give university and college students full visibility and control over their finances. By categorizing everyday spending across essentials like tuition, rent, groceries, and leisure, the platform helps students manage tight semester budgets, track recurring subscriptions, and spot unhealthy spending trends before they impact academic goals.

The architecture pairs a high-performance Django REST Framework backend with a responsive, component-driven React and Vite frontend. Built with modern security and development workflows in mind, the backend uses **SQLite (`backend/db.sqlite3`) by default** (with optional MySQL support via `DB_ENGINE` or `DATABASE_URL`), environment-driven configurations via `django-environ`, and origin-restricted CORS headers, while the frontend leverages React Router for seamless navigation and Recharts for interactive financial visualizations and budget analytics.

---

## Run on a new machine

Exact steps for **Windows PowerShell**:

1. **Clone the repository and open it**:
   ```powershell
   git clone https://github.com/Purushotham-28/student-expense-tracker.git
   cd student-expense-tracker
   ```

2. **Create and activate a Python virtual environment, then install backend dependencies**:
   ```powershell
   cd backend
   python -m venv venv
   .\venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   ```

3. **Create `.env` from `.env.example` and add your keys** (`SECRET_KEY`, `CLAUDE_API_KEY` if using AI Copilot):
   ```powershell
   Copy-Item ..\.env.example ..\.env
   notepad ..\.env
   ```
   > SQLite (`backend\db.sqlite3`) is used automatically—leave all `DB_*` and `DATABASE_URL` lines commented out unless you specifically want MySQL.

4. **(Optional) Transfer existing data from another machine**:
   - **Option A — Copy SQLite file directly**: copy your existing `db.sqlite3` into `backend\db.sqlite3`, then run `python manage.py migrate`.
   - **Option B — Portable JSON export/import**:
     On the **old machine** (inside `backend\` with its venv activated):
     ```powershell
     python scripts\export_data.py
     ```
     Copy the generated `backend\data_backup.json` into `backend\` on the **new machine**, then run:
     ```powershell
     python scripts\import_data.py
     ```

5. **Run migrations (if not already run by `import_data.py`) and start the Django server**:
   ```powershell
   python manage.py migrate
   python manage.py runserver
   ```
   You should see `Using database: sqlite3 (db.sqlite3)` in the console output. Verify health at `http://127.0.0.1:8000/api/health/`.

6. **In a second PowerShell terminal, install and start the React + Vite frontend**:
   ```powershell
   cd frontend
   npm install
   npm run dev
   ```
   Open `http://localhost:5173/` in your browser.

---

## Getting Started Locally

### Prerequisites
- **Python 3.11+** installed
- **Node.js 20+** and **npm** installed
- **SQLite** (bundled with Python — used by default; MySQL is optional)

---

### Backend Setup (Django)

1. **Navigate to the backend directory**:
   ```bash
   cd backend
   ```

2. **Activate the virtual environment**:
   - On Windows:
     ```bash
     .\venv\Scripts\activate
     ```
   - On Linux/macOS:
     ```bash
     source venv/bin/activate
     ```

3. **Install dependencies** (if setting up fresh):
   ```bash
   pip install -r requirements.txt
   ```

4. **Configure environment variables**:
   Copy `.env.example` from the root directory to `.env` in the root or `backend/` and update your MySQL credentials:
   ```bash
   cp ../.env.example ../.env
   ```

5. **Run database migrations**:
   ```bash
   python manage.py migrate
   ```

6. **Start the Django development server**:
   ```bash
   python manage.py runserver
   ```
   The backend API will be available at `http://127.0.0.1:8000/`. You can verify API health at `http://127.0.0.1:8000/api/health/`.

---

### Frontend Setup (React + Vite)

1. **Navigate to the frontend directory**:
   ```bash
   cd frontend
   ```

2. **Install npm dependencies**:
   ```bash
   npm install
   ```

3. **Start the Vite development server**:
   ```bash
   npm run dev
   ```
   The frontend application will be running at `http://localhost:5173/`.

---

## Project Structure

```text
student-expense-tracker/
├── backend/
│   ├── config/          # Django project configuration & settings
│   ├── core/            # Core app (APIs, models, views)
│   ├── manage.py        # Django management script
│   └── requirements.txt # Python dependencies
├── frontend/
│   ├── src/             # React application source code
│   ├── package.json     # Node.js dependencies & scripts
│   └── vite.config.js   # Vite configuration
├── docs/
│   └── notes.md         # Developer documentation and notes
├── .env.example         # Template for environment variables
├── .gitignore           # Git ignore rules for Python, Node, & secrets
└── README.md            # Project documentation & local setup instructions
```
