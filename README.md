# Data Center Cooling Failure Prediction Using ANN

An AI-powered data center cooling prediction system that uses an Artificial Neural Network (ANN) to forecast server inlet temperatures at 30-minute and 60-minute horizons. The project combines machine learning, a FastAPI backend, and a React dashboard to support thermal monitoring and alert management.

## Project Overview

Data centers generate substantial heat, making effective cooling essential for reliable server operation. This project uses historical sensor measurements to predict future server inlet temperatures and help identify potential thermal risks.

The system includes:

- ANN-based multi-output temperature forecasting.
- Historical prediction visualization.
- Cooling threshold alerts and alert management.
- System health and model diagnostics.
- Secure login and protected dashboard access.

**Important:** The current forecasting workflow uses historical recorded data. Predictions should not be interpreted as live sensor forecasts or verified cooling failures.

## Technology Stack

| Component | Technologies |
|---|---|
| Frontend | React, Vite, JavaScript, CSS |
| Backend | Python, FastAPI, Uvicorn |
| Machine Learning | TensorFlow, Keras, Scikit-learn |
| Data Processing | NumPy, Pandas |
| Database | SQLite, SQLAlchemy |
| Authentication | JWT, Argon2 |
| Testing | Pytest, HTTPX |

## Machine Learning Model

The project uses an Artificial Neural Network for multi-output regression.

**Model architecture:**

`Input → Flatten → Dense(128) → Dense(64) → Dense(32) → Output(2)`

- **Input:** 12 historical time steps with 12 aggregated features.
- **Output 1:** Server inlet temperature forecast after 30 minutes.
- **Output 2:** Server inlet temperature forecast after 60 minutes.
- **Preprocessing:** Feature scaling using saved scalers.
- **Framework:** TensorFlow/Keras.

### Model Evaluation

The following metrics are from the project's recorded evaluation results.

| Forecast Horizon | MAE | RMSE | R² |
|---|---:|---:|---:|
| 30 minutes | 0.2250 | 0.3242 | 0.8782 |
| 60 minutes | 0.3378 | 0.4563 | 0.7590 |

These values represent the evaluated model performance, not guaranteed future prediction accuracy.

## Dataset and Processing

The project uses historical data from the HazardNet data center sensor dataset.

The raw sensor data contains 50,573 timestamp records and 3,312 sensor measurements per timestamp.

Feature engineering aggregates sensor measurements into statistical features, including:

- Mean
- Standard deviation
- Minimum
- Maximum

The resulting features are used to construct time-series input sequences for ANN training and forecasting.

The dataset represents historical recorded measurements from 2019.

**Dataset note:** Large raw dataset files are excluded from this GitHub repository. The processed datasets and model artifacts required by the application are included.

## Application Features

### Dashboard Overview

- Forecast analytics and prediction trends.
- Model evaluation metrics.
- Dataset and model information.
- System health summary.
- Alert overview.

### Predictions

- Historical temperature forecasts.
- 30-minute and 60-minute prediction results.
- Prediction history and filtering.
- Model performance information.

### Cooling Alerts

- Thermal threshold monitoring.
- Alert severity and status tracking.
- Alert acknowledgement and resolution.
- Alert history.

A threshold crossing is an indication requiring attention; it does not independently confirm a cooling failure.

### System Status

- Backend and application health information.
- Model artifact availability.
- Evaluation report status.
- System diagnostics.

### Authentication

- Login functionality.
- JWT-based authentication.
- Protected dashboard routes.

## Project Structure

```text
Data-Center-Cooling-Predictor/
│
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   └── routes/
│   │   ├── database/
│   │   ├── schemas/
│   │   ├── services/
│   │   ├── utils/
│   │   ├── config.py
│   │   └── main.py
│   ├── tests/
│   └── requirements.txt
│
├── frontend/
│   ├── public/
│   │   └── images/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── services/
│   │   └── styles/
│   ├── .env.example
│   ├── package.json
│   └── package-lock.json
│
├── data/
│   ├── predictions/
│   └── processed/
│
├── models/
│   ├── preprocessing/
│   ├── aggregate_ann_model.keras
│   ├── aggregate_X_scaler.pkl
│   └── aggregate_y_scaler.pkl
│
├── notebooks/
│   ├── 01_data_understanding.ipynb
│   ├── 02_eda.ipynb
│   ├── 03_data_preprocessing.ipynb
│   ├── 04_feature_engineering.ipynb
│   ├── 05_ann_experiments.ipynb
│   └── 06_model_evaluation.ipynb
│
├── reports/
│   ├── aggregate_ann_evaluation.csv
│   └── final_ann_evaluation_metrics.csv
│
├── scripts/
│
├── .gitignore
├── pytest.ini
└── README.md
```

## Installation and Setup

### Prerequisites

- Python 3.12
- Node.js and npm
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/chavansantosh/Data-Center-Cooling-Predictor.git
cd Data-Center-Cooling-Predictor
```

### 2. Backend Setup

Create and activate a virtual environment:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

Install Python dependencies:

```powershell
pip install -r backend\requirements.txt
```

Configure the backend environment variables in the root `.env` file. Use a secure JWT secret and configure the database URL if needed. Do not commit `.env` or production secrets.

Start the backend:

```powershell
python -m uvicorn app.main:app --app-dir backend --reload
```

Backend URL: `http://127.0.0.1:8000`

API documentation: `http://127.0.0.1:8000/docs`

### 3. Frontend Setup

Open another terminal:

```powershell
cd frontend
npm ci
npm run dev
```

Frontend URL: `http://localhost:5173`

Configure frontend environment variables using the provided `frontend/.env.example` if required by your setup.

### 4. Run Backend Tests

From the project root, with the virtual environment activated:

```powershell
python -m pytest
```

## Production Build

From the frontend directory:

```powershell
npm run build
```

The production build is generated in the `frontend/dist` directory.

## Current Verification Results

- Frontend production build: Successful.
- Backend automated tests: 24 passed.
- Backend test coverage includes API and historical feature tests.

## Future Improvements

Potential future enhancements include:

- Integration with live sensor streams.
- Real-time prediction updates.
- Advanced model monitoring.
- Deployment and production infrastructure.

## Disclaimer

This project is an educational and machine learning application developed for data center cooling analysis. Its historical predictions and threshold alerts are intended for analytical and demonstration purposes and should not replace professional data center monitoring systems.

---

**Developed as a Data Science and Artificial Intelligence project.**
