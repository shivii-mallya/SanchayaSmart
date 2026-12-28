
from flask import Flask, jsonify
from flask_cors import CORS

app = Flask(__name__)

# Allow the frontend to communicate with the backend
CORS(app)


@app.route("/")
def home():
    return jsonify({
        "message": "Welcome to Sanchaya Smart Backend!",
        "status": "Running"
    })


@app.route("/api/health")
def health_check():
    return jsonify({
        "status": "healthy",
        "application": "Sanchaya Smart"
    })


if __name__ == "__main__":
    app.run(debug=True)
