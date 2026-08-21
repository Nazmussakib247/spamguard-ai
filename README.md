# SpamGuard AI

I built **SpamGuard AI** as a practical spam-detection dashboard that I could actually use, test, and improve—not just a static machine-learning demo. The project gives me a clean interface for checking individual emails, working with labeled datasets, training classifiers, and reviewing the results over time.

The frontend is designed to work on its own, so the basic detector does not depend on a server. When I run the optional FastAPI backend, the application can use trained scikit-learn models for prediction and dataset training as well.

**Author:** [Nazmus Sakib](https://github.com/Nazmussakib247)  
**LinkedIn:** [linkedin.com/in/nazmussakib247](https://www.linkedin.com/in/nazmussakib247/)

## Why I built it

Spam detection is a good problem for understanding the complete path from raw text to a useful product. I wanted this project to show more than a classifier score. It should also explain why an email was flagged, show the important indicators, keep a local history of analyses, and make it easy to experiment with a dataset.

I also wanted the project to remain honest about what it is doing. The browser engine uses transparent keyword and rule-based scoring. It is not presented as a neural network. The optional backend uses real TF-IDF pipelines with scikit-learn classifiers when server-side training is enabled.

## What the application can do

- Analyze an email and return a spam or ham verdict with confidence and risk level.
- Highlight suspicious and safe-context words inside the subject and message body.
- Detect links, suspicious domains, excessive capitalization, repeated words, and urgency patterns.
- Import labeled CSV files, preview the data, run batch analysis, and export results.
- Train a browser-side model or use the optional backend for server-side training.
- Review previous analyses through history and explore trends through analytics.
- Handle English and Bangla text in the local analysis engine.
- Continue working locally when the backend is unavailable.

## How the project is organized

```text
09_spamguard-ai-dashboard/
├── frontend/                  # React, Vite, TypeScript, and Tailwind UI
│   ├── public/                # Static assets and social preview image
│   ├── src/
│   │   ├── components/        # Shared UI and product components
│   │   ├── data/              # Demo and sample data
│   │   ├── hooks/             # Reusable React hooks
│   │   ├── lib/               # Spam engine, API client, and utilities
│   │   ├── pages/             # Route-level screens
│   │   └── test/              # Vitest setup and test suites
│   ├── package.json
│   └── vite.config.ts
├── backend/                   # FastAPI and scikit-learn service
│   ├── app/
│   │   ├── __init__.py
│   │   └── main.py            # Backend implementation
│   ├── main.py                # Compatibility entrypoint for uvicorn
│   └── requirements.txt
├── .github/workflows/ci.yml   # Automated frontend and backend checks
├── .gitignore
└── README.md
```

## Run the frontend

From the project root:

```powershell
cd frontend
npm install
npm run dev
```

The frontend works without the Python service. If I want to connect it to the backend, I copy the environment template and set the API URL:

```powershell
Copy-Item .env.example .env
```

Then I set this value in `frontend/.env`:

```env
VITE_API_URL=http://localhost:8000
```

Useful frontend checks:

```powershell
cd frontend
npm run lint
npx tsc --noEmit
npm test
npm run build
```

## Run the backend

The backend is optional for local-first use, but it adds real server-side model training and prediction.

```powershell
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

The backend implementation lives in `backend/app/main.py`. I kept `backend/main.py` as a small compatibility entrypoint so the familiar command `uvicorn main:app` continues to work.

The main routes are:

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/api/health` | Check whether the service is alive. |
| `GET` | `/api/model/status` | View the active model status. |
| `POST` | `/api/predict` | Classify one email. |
| `POST` | `/api/train` | Train a model from an uploaded CSV file. |

## Dataset format

The recommended CSV format is:

```csv
email_text,label
"Congratulations! You won a free prize!",spam
"Please review the attached project report.",ham
```

The text column can be named `email_text`, `text`, `body`, `message`, or `sms`. Labels can be `spam` and `ham`, or numeric `1` and `0`.

## How I check the project

Before I consider a change ready, I run the same checks locally that the repository uses in CI:

```powershell
cd frontend
npm run lint
npx tsc --noEmit
npm test
npm run build

cd ..\backend
python -m py_compile main.py app\main.py
python -c "from main import app; print(app.title)"
```

GitHub Actions runs the frontend lint, typecheck, test, and production build jobs, followed by a backend dependency and import check.

## Current limitations

This is a local-first project rather than a hosted multi-user SaaS application. Analysis history and dataset data are stored in the browser, there is no authentication layer, and the browser analysis engine is intentionally heuristic. For larger or shared deployments, I would add a database, authentication, stronger model evaluation, and a proper job queue for training.

## Ownership

All rights Reserved by **Nazmus Sakib**.

- GitHub: [Nazmussakib247](https://github.com/Nazmussakib247)
- LinkedIn: [Nazmus Sakib](https://www.linkedin.com/in/nazmussakib247/)
