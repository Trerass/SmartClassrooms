import json
import os
from datetime import datetime, timezone

import cv2
import paho.mqtt.client as mqtt
from dotenv import load_dotenv
from ultralytics import YOLO

load_dotenv()

MQTT_HOST = os.getenv("MQTT_HOST", "localhost")
MQTT_PORT = int(os.getenv("MQTT_PORT", "1883"))
MQTT_TOPIC = os.getenv("MQTT_TOPIC", "campus/eafit/aulas/38-101/detections")
CLASSROOM_ID = os.getenv("CLASSROOM_ID", "38-101")
MODEL_PATH = os.getenv("MODEL_PATH", "yolov8n.pt")
CONFIDENCE_THRESHOLD = float(os.getenv("CONFIDENCE_THRESHOLD", "0.45"))


def count_people(model, frame):
    results = model(frame, verbose=False)[0]
    people = [
        box for box in results.boxes
        if int(box.cls[0]) == 0 and float(box.conf[0]) >= CONFIDENCE_THRESHOLD
    ]
    confidence = max([float(box.conf[0]) for box in people], default=0.0)
    return len(people), confidence


def main():
    model = YOLO(MODEL_PATH)
    mqtt_client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2)
    mqtt_client.connect(MQTT_HOST, MQTT_PORT)

    camera_url = os.getenv("CAMERA_URL", "0")
    capture = cv2.VideoCapture(int(camera_url) if camera_url.isdigit() else camera_url)

    while True:
      ok, frame = capture.read()
      if not ok:
          break

      people_count, confidence = count_people(model, frame)
      payload = {
          "aulaId": CLASSROOM_ID,
          "peopleCount": people_count,
          "confidence": confidence,
          "occupied": people_count > 0,
          "source": "yolo",
          "timestamp": datetime.now(timezone.utc).isoformat()
      }
      mqtt_client.publish(MQTT_TOPIC, json.dumps(payload), qos=1)

      if cv2.waitKey(15000) == ord("q"):
          break

    capture.release()


if __name__ == "__main__":
    main()
