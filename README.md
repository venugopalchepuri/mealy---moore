# StateShift
### Mealy ↔ Moore Machine Converter & Visual Simulation Platform

**StateShift** is a high-performance, mathematically rigorous engineering and academic tool designed for Automata Theory, Formal Languages, and Finite-State Machine (FSM) transformations. It converts arbitrary finite-state machines between **Mealy** and **Moore** representations with full step-by-step formal mathematical proofs, dynamic interactive state graphs, canonical transition matrix generation, and synchronized simulation equivalence verification.

---

## 🌟 Key Features

1. **Bidirectional Conversion**:
   - **Mealy → Moore** via formal State Splitting ($q \mapsto \langle q, \lambda \rangle$) and initial state output convention resolution.
   - **Moore → Mealy** via destination-state output mapping ($\lambda_{Mealy}(A, x) = \lambda'_{Moore}(B)$).
2. **Interactive State Diagram Canvas**:
   - Automated Dagre hierarchical layout.
   - Distinct textbook notation for initial states (`start ──► ((q0))`) and Moore output badges (`/out`).
   - Clean top-anchored self-loops (`SelfLoopEdge`) that never collide with straight transition edges.
   - High-DPI ($2.5\times$) PNG export, scalable vector SVG export, clipboard image copy, and fullscreen mode.
3. **Canonical Transition Matrix**:
   - Textbook matrix format:
     $$\text{Present State} \quad|\quad \text{Output} \quad|\quad \text{Next State for } i_0 \quad|\quad \text{Next State for } i_1 \dots$$
   - One-click copy formatted matrix and CSV download.
4. **Side-by-Side Comparison Workspace**:
   - Simultaneously renders the source machine and converted machine side-by-side with an animated central transformation indicator.
5. **Interactive Simulation & Equivalence Verification**:
   - Input test sequences ($w \in \Sigma^*$) and execute step-by-step playback with real-time state node glowing on the canvas.
   - Dual-tape verification confirming output sequence equivalence.
6. **Built-in Benchmark Automata Presets**:
   - State Splitting 3-state machine ($q_0, q_1, q_2$)
   - 2-State Parity Detector
   - 2's Complement Generator
   - Modulo-3 Counter (Moore)
   - Traffic Signal Controller

---

## 🏗️ Architecture & Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, `@xyflow/react` (React Flow), Dagre graph layout, Lucide icons, Framer Motion, Canvas Confetti.
- **Backend**: Python 3.12, FastAPI, Pydantic v2, Uvicorn.
- **Testing**: Pytest (25 comprehensive unit and integration tests passing).

---

## 🚀 Quickstart (Local)

### 1. Prerequisites
- Python 3.10+
- Node.js 18+ and npm

### 2. Install & Run Backend
```bash
# Install Python dependencies
pip install -r requirements.txt

# Run FastAPI backend (with auto-reload)
python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
```

### 3. Build & Run Frontend
```bash
cd frontend
npm install
npm run build   # builds production assets served by FastAPI
# or for Vite HMR dev server:
npm run dev
```

The application is served at **http://127.0.0.1:8000** and API documentation at **http://127.0.0.1:8000/docs**.

---

## 🧪 Running Tests

```bash
# Run backend test suite (25 tests)
python -m pytest

# Run frontend build verification
cd frontend
npm run build
```

---

## 🌐 1-Click Hosting & Deployment Guide

StateShift is fully containerized and pre-configured for free and production cloud hosts:

### Option 1: Render (Recommended - Free & Easy)
1. Push this repository to your **GitHub** account.
2. Sign in to [Render](https://render.com).
3. Click **New +** → **Blueprint**, select your GitHub repository, and click **Apply**.
   *(StateShift uses `render.yaml` to automatically install Node, build the React SPA, install Python requirements, and launch Uvicorn).*

### Option 2: Railway / Fly.io / Cloud Run (Docker)
This repository includes a multi-stage production `Dockerfile`:
```bash
# Build the Docker image
docker build -t stateshift .

# Run the container locally
docker run -p 8000:8000 stateshift
```
On **Railway** or **Fly.io**, simply connect your GitHub repo and select "Deploy with Dockerfile".

---

## 📄 License

MIT License. Designed for academic and engineering excellence.
