from flask import Flask, render_template, request, jsonify
import os
import json
import shutil
from ml.classifier import predict_image, reload_vision_model, train_vision_model
from ml.chatbot import get_response, reload_model as reload_chat_model
from ml.chatbot_train import train_chatbot_model

app = Flask(__name__)
app.config['UPLOAD_FOLDER'] = 'uploads'
app.config['TRAINING_DATA_FOLDER'] = 'uploads/training_data'
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)
os.makedirs(app.config['TRAINING_DATA_FOLDER'], exist_ok=True)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/chatbot')
def chatbot_page():
    return render_template('chatbot.html')

@app.route('/upload', methods=['POST'])
def upload():
    if 'image' not in request.files:
        return jsonify({'error': 'No file part'}), 400
    file = request.files['image']
    if file.filename == '':
        return jsonify({'error': 'No selected file'}), 400
    if file:
        file_path = os.path.join(app.config['UPLOAD_FOLDER'], file.filename)
        file.save(file_path)
        try:
            label, confidence = predict_image(file_path)
            return jsonify({'label': label, 'confidence': f"{confidence:.2f}%"})
        except Exception as e:
            return jsonify({'error': str(e)}), 500

@app.route('/chat', methods=['POST'])
def chat():
    user_input = request.json.get('message')
    if not user_input:
        return jsonify({'error': 'No message provided'}), 400
    response = get_response(user_input)
    return jsonify({'response': response})

@app.route('/train_chat', methods=['POST'])
def train_chat():
    data = request.json
    tag = data.get('tag')
    patterns = data.get('patterns', [])
    responses = data.get('responses', [])
    epochs = int(data.get('epochs', 200))
    
    if not tag or not patterns or not responses:
        return jsonify({'error': 'Missing tag, patterns, or responses'}), 400
        
    intents_path = os.path.join(os.path.dirname(__file__), 'data', 'intents.json')
    try:
        with open(intents_path, 'r') as f:
            intents = json.load(f)
            
        tag_exists = False
        for i in intents['intents']:
            if i['tag'] == tag:
                i['patterns'].extend([p for p in patterns if p not in i['patterns']])
                i['responses'].extend([r for r in responses if r not in i['responses']])
                tag_exists = True
                break
        if not tag_exists:
            intents['intents'].append({"tag": tag, "patterns": patterns, "responses": responses})
            
        with open(intents_path, 'w') as f:
            json.dump(intents, f, indent=2)
            
        train_chatbot_model(epochs=epochs)
        reload_chat_model()
        return jsonify({'message': f'Chatbot retrained successfully for {epochs} epochs'})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/train_chat_file', methods=['POST'])
def train_chat_file():
    if 'file' not in request.files:
        return jsonify({'error': 'No file part'}), 400
    file = request.files['file']
    epochs = int(request.form.get('epochs', 200))
    
    if file.filename == '':
        return jsonify({'error': 'No selected file'}), 400
        
    try:
        content = file.read()
        uploaded_data = json.loads(content)
        
        new_intents = []
        if isinstance(uploaded_data, dict):
            if "intents" in uploaded_data:
                new_intents = uploaded_data["intents"]
            else:
                new_intents = [uploaded_data]
        elif isinstance(uploaded_data, list):
            new_intents = uploaded_data
        else:
            return jsonify({'error': 'Invalid JSON structure'}), 400
            
        for intent in new_intents:
            if not isinstance(intent, dict) or 'tag' not in intent or 'patterns' not in intent or 'responses' not in intent:
                return jsonify({'error': 'Intents must contain tag, patterns, and responses'}), 400
                
        intents_path = os.path.join(os.path.dirname(__file__), 'data', 'intents.json')
        with open(intents_path, 'r') as f:
            intents = json.load(f)
            
        for new_intent in new_intents:
            tag = new_intent['tag']
            tag_exists = False
            for i in intents['intents']:
                if i['tag'] == tag:
                    i['patterns'].extend([p for p in new_intent['patterns'] if p not in i['patterns']])
                    i['responses'].extend([r for r in new_intent['responses'] if r not in i['responses']])
                    tag_exists = True
                    break
            if not tag_exists:
                intents['intents'].append(new_intent)
                
        with open(intents_path, 'w') as f:
            json.dump(intents, f, indent=2)
            
        train_chatbot_model(epochs=epochs)
        reload_chat_model()
        return jsonify({'message': f'Chatbot retrained successfully with uploaded intents for {epochs} epochs'})
    except json.JSONDecodeError:
        return jsonify({'error': 'File is not a valid JSON'}), 400
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/upload_training_image', methods=['POST'])
def upload_training_image():
    if 'image' not in request.files:
        return jsonify({'error': 'No file part'}), 400
    file = request.files['image']
    label = request.form.get('label')
    
    if not label or file.filename == '':
        return jsonify({'error': 'Missing label or file'}), 400
        
    label_dir = os.path.join(app.config['TRAINING_DATA_FOLDER'], label)
    os.makedirs(label_dir, exist_ok=True)
    
    file_path = os.path.join(label_dir, file.filename)
    file.save(file_path)
    return jsonify({'message': f'Image saved for class {label}'})

@app.route('/train_vision', methods=['POST'])
def train_vision():
    data = request.json or {}
    epochs = int(data.get('epochs', 5))
    
    data_dir = app.config['TRAINING_DATA_FOLDER']
    if not os.path.exists(data_dir):
        return jsonify({'error': 'No training data available'}), 400
        
    classes = [d for d in os.listdir(data_dir) if os.path.isdir(os.path.join(data_dir, d))]
    
    if len(classes) < 2:
        return jsonify({'error': f'Need at least 2 classes to train vision model, found {len(classes)}'}), 400
        
    try:
        train_vision_model(data_dir, epochs=epochs)
        reload_vision_model()
        return jsonify({'message': f'Vision model retrained successfully on {len(classes)} classes for {epochs} epochs'})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    app.run(debug=True)
