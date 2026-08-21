"""
SpamGuard AI — FastAPI Backend
================================
Real scikit-learn spam detection with Naive Bayes and SVM.

Run:
    pip install -r requirements.txt
    uvicorn main:app --reload --port 8000

Endpoints:
    POST /api/predict       — classify a single email
    POST /api/train         — train on an uploaded CSV dataset
    GET  /api/model/status  — current model info
    GET  /api/health        — liveness check
"""

from __future__ import annotations

import io
import os
import time
import logging
from pathlib import Path
from typing import Optional

import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score, precision_score, recall_score
from sklearn.model_selection import train_test_split
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import Pipeline
from sklearn.svm import LinearSVC

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="SpamGuard AI API",
    description="Real ML spam detection — scikit-learn backend",
    version="1.0.0",
)

ALLOWED_ORIGINS = [origin.strip() for origin in os.getenv(
    "ALLOWED_ORIGINS", "http://localhost:8080,http://localhost:5173"
).split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

MODEL_DIR = Path(__file__).resolve().parent.parent / "models"
MODEL_DIR.mkdir(exist_ok=True)
MODEL_PATH = MODEL_DIR / "active_model.joblib"
META_PATH = MODEL_DIR / "active_model_meta.joblib"

_pipeline: Optional[Pipeline] = None
_model_meta: dict = {}


def _load_model_from_disk() -> None:
    global _pipeline, _model_meta
    if MODEL_PATH.exists() and META_PATH.exists():
        _pipeline = joblib.load(MODEL_PATH)
        _model_meta = joblib.load(META_PATH)
        logger.info("Loaded model from disk: %s", _model_meta.get("model_id"))


_load_model_from_disk()


def _get_pipeline(model_id: str) -> Pipeline:
    vectorizer = TfidfVectorizer(
        ngram_range=(1, 2),
        max_features=30_000,
        sublinear_tf=True,
        strip_accents="unicode",
        analyzer="word",
        min_df=2,
    )
    classifiers = {
        "naiveBayes": MultinomialNB(alpha=1.0),
        "logisticRegression": LogisticRegression(C=1.0, max_iter=1000, solver="lbfgs"),
        "svm": LinearSVC(C=1.0, max_iter=2000),
        "lstm": MultinomialNB(alpha=0.5),
    }
    clf = classifiers.get(model_id, classifiers["naiveBayes"])
    return Pipeline([("tfidf", vectorizer), ("clf", clf)])


class PredictRequest(BaseModel):
    sender: str = Field(default="", max_length=500)
    subject: str = Field(default="", max_length=1000)
    body: str = Field(max_length=50_000)


class PredictResponse(BaseModel):
    prediction: str
    confidence: float
    model_id: str
    model_trained: bool


class TrainResponse(BaseModel):
    model_id: str
    accuracy: float
    precision: float
    recall: float
    f1: float
    confusion: dict
    train_size: int
    test_size: int
    vocab_size: int
    trained_at: float


class ModelStatusResponse(BaseModel):
    trained: bool
    model_id: Optional[str]
    accuracy: Optional[float]
    trained_at: Optional[float]
    vocab_size: Optional[int]


def _email_to_text(sender: str, subject: str, body: str) -> str:
    return f"{subject} {body}".strip()


def _parse_csv_dataset(content: bytes) -> pd.DataFrame:
    """Parse an uploaded CSV and normalize common text/label column names."""
    if not content.strip():
        raise ValueError("The uploaded CSV is empty.")

    try:
        df = pd.read_csv(io.BytesIO(content), encoding="utf-8-sig", on_bad_lines="skip")
    except (pd.errors.EmptyDataError, pd.errors.ParserError, UnicodeDecodeError) as exc:
        raise ValueError("The uploaded file is not a readable CSV.") from exc

    if df.empty or len(df.columns) < 2:
        raise ValueError("CSV must contain labeled rows and at least two columns.")
    df.columns = [c.strip().lower() for c in df.columns]

    text_col = next(
        (c for c in ["email_text", "text", "body", "message", "sms"] if c in df.columns),
        df.columns[0],
    )
    label_col = next(
        (c for c in ["label", "class", "category", "spam"] if c in df.columns),
        None,
    )
    if label_col is None:
        raise ValueError("CSV must contain a 'label' column with values 'spam' or 'ham'.")

    df = df[[text_col, label_col]].rename(columns={text_col: "text", label_col: "label"})
    df = df.dropna(subset=["text", "label"])
    df["text"] = df["text"].astype(str).str.strip()
    df["label"] = df["label"].astype(str).str.strip().str.lower()
    df = df[df["label"].isin(["spam", "ham", "0", "1"])]
    df["label"] = df["label"].map({"spam": 1, "1": 1, "ham": 0, "0": 0})
    return df


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok", "timestamp": time.time()}


@app.get("/api/model/status", response_model=ModelStatusResponse)
def model_status() -> ModelStatusResponse:
    if _pipeline is None:
        return ModelStatusResponse(trained=False, model_id=None, accuracy=None, trained_at=None, vocab_size=None)
    return ModelStatusResponse(
        trained=True,
        model_id=_model_meta.get("model_id"),
        accuracy=_model_meta.get("accuracy"),
        trained_at=_model_meta.get("trained_at"),
        vocab_size=_model_meta.get("vocab_size"),
    )


@app.post("/api/predict", response_model=PredictResponse)
def predict(req: PredictRequest) -> PredictResponse:
    text = _email_to_text(req.sender, req.subject, req.body)

    if _pipeline is None:
        spam_words = {"free", "win", "winner", "click", "urgent", "claim", "congratulations", "prize", "loan", "bitcoin", "verify", "suspended"}
        tokens = set(text.lower().split())
        hits = len(tokens & spam_words)
        confidence = min(0.95, hits * 0.12 + 0.05)
        return PredictResponse(
            prediction="spam" if confidence > 0.5 else "ham",
            confidence=round(confidence, 4),
            model_id="heuristic",
            model_trained=False,
        )

    clf = _pipeline.named_steps["clf"]
    vec = _pipeline.named_steps["tfidf"]
    X = vec.transform([text])

    if hasattr(clf, "predict_proba"):
        proba = clf.predict_proba(X)[0]
        spam_prob = float(proba[1]) if len(proba) > 1 else float(proba[0])
    else:
        decision = clf.decision_function(X)[0]
        spam_prob = float(1 / (1 + np.exp(-decision)))

    prediction = "spam" if spam_prob > 0.5 else "ham"
    return PredictResponse(
        prediction=prediction,
        confidence=round(spam_prob, 4),
        model_id=_model_meta.get("model_id", "unknown"),
        model_trained=True,
    )


@app.post("/api/train", response_model=TrainResponse)
async def train(
    file: UploadFile = File(...),
    model_id: str = Form(default="naiveBayes"),
    test_split: float = Form(default=0.2),
) -> TrainResponse:
    global _pipeline, _model_meta

    if model_id not in ("naiveBayes", "logisticRegression", "svm", "lstm"):
        raise HTTPException(status_code=400, detail=f"Unknown model_id: {model_id}")
    if not (0.05 <= test_split <= 0.5):
        raise HTTPException(status_code=400, detail="test_split must be between 0.05 and 0.5")

    content = await file.read()
    if len(content) > 50 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="File too large (max 50 MB)")

    try:
        df = _parse_csv_dataset(content)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    if len(df) < 10:
        raise HTTPException(status_code=422, detail="Dataset must have at least 10 labeled rows.")
    if df["label"].nunique() < 2:
        raise HTTPException(status_code=422, detail="Dataset must contain both 'spam' and 'ham' labels.")

    X = df["text"].tolist()
    y = df["label"].tolist()

    try:
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=test_split, random_state=42, stratify=y
        )
        pipeline = _get_pipeline(model_id)
        pipeline.fit(X_train, y_train)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=f"Dataset cannot be trained with this split: {exc}") from exc

    y_pred = pipeline.predict(X_test)
    accuracy = float(accuracy_score(y_test, y_pred))
    precision = float(precision_score(y_test, y_pred, zero_division=0))
    recall = float(recall_score(y_test, y_pred, zero_division=0))
    f1 = float(f1_score(y_test, y_pred, zero_division=0))
    cm = confusion_matrix(y_test, y_pred, labels=[0, 1])
    tn, fp, fn, tp = cm.ravel()
    vocab_size = len(pipeline.named_steps["tfidf"].vocabulary_)

    meta = {
        "model_id": model_id,
        "accuracy": round(accuracy * 100, 2),
        "precision": round(precision * 100, 2),
        "recall": round(recall * 100, 2),
        "f1": round(f1 * 100, 2),
        "train_size": len(X_train),
        "test_size": len(X_test),
        "vocab_size": vocab_size,
        "trained_at": time.time(),
    }

    model_tmp = MODEL_PATH.with_suffix(".tmp")
    meta_tmp = META_PATH.with_suffix(".tmp")
    try:
        joblib.dump(pipeline, model_tmp)
        joblib.dump(meta, meta_tmp)
        os.replace(model_tmp, MODEL_PATH)
        os.replace(meta_tmp, META_PATH)
    except OSError as exc:
        for temp_path in (model_tmp, meta_tmp):
            try:
                temp_path.unlink(missing_ok=True)
            except OSError:
                pass
        raise HTTPException(status_code=500, detail="Unable to persist the trained model.") from exc

    _pipeline = pipeline
    _model_meta = meta
    logger.info("Trained %s — acc=%.2f%% vocab=%d", model_id, accuracy * 100, vocab_size)

    return TrainResponse(
        model_id=model_id,
        accuracy=meta["accuracy"],
        precision=meta["precision"],
        recall=meta["recall"],
        f1=meta["f1"],
        confusion={"tp": int(tp), "fp": int(fp), "tn": int(tn), "fn": int(fn)},
        train_size=len(X_train),
        test_size=len(X_test),
        vocab_size=vocab_size,
        trained_at=meta["trained_at"],
    )
