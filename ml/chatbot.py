import nltk
from nltk.stem import WordNetLemmatizer
import pickle
import numpy as np
import torch
import torch.nn as nn
import json
import random
import os

lemmatizer = WordNetLemmatizer()

class NeuralNet(nn.Module):
    def __init__(self, input_size, hidden_size, num_classes):
        super(NeuralNet, self).__init__()
        self.l1 = nn.Linear(input_size, hidden_size)
        self.relu = nn.ReLU()
        self.dropout = nn.Dropout(0.5)
        self.l2 = nn.Linear(hidden_size, hidden_size // 2)
        self.l3 = nn.Linear(hidden_size // 2, num_classes)
    
    def forward(self, x):
        out = self.l1(x)
        out = self.relu(out)
        out = self.dropout(out)
        out = self.l2(out)
        out = self.relu(out)
        out = self.dropout(out)
        out = self.l3(out)
        return out

model = None
words = None
classes = None
intents = None

def reload_model():
    global model, words, classes, intents
    model_path = os.path.join(os.path.dirname(__file__), 'chatbot_model.pth')
    intents_path = os.path.join(os.path.dirname(__file__), '..', 'data', 'intents.json')
    try:
        data = torch.load(model_path, weights_only=True)
        input_size = data["input_size"]
        hidden_size = data["hidden_size"]
        output_size = data["output_size"]
        words = data["words"]
        classes = data["classes"]
        
        model = NeuralNet(input_size, hidden_size, output_size)
        model.load_state_dict(data["model_state"])
        model.eval()
        
        intents = json.loads(open(intents_path).read())
        print("Chatbot model loaded successfully.")
    except Exception as e:
        print("Error loading chatbot model:", e)

# Initial load
reload_model()

def clean_up_sentence(sentence):
    sentence_words = nltk.word_tokenize(sentence)
    sentence_words = [lemmatizer.lemmatize(word.lower()) for word in sentence_words]
    return sentence_words

def bow(sentence, words, show_details=True):
    sentence_words = clean_up_sentence(sentence)
    bag = [0] * len(words)
    for s in sentence_words:
        for i, w in enumerate(words):
            if w == s:
                bag[i] = 1
    return np.array(bag, dtype=np.float32)

def predict_class(sentence, model):
    p = bow(sentence, words, show_details=False)
    X = torch.from_numpy(p).unsqueeze(0)
    
    with torch.no_grad():
        output = model(X)
        probabilities = torch.softmax(output, dim=1)
    
    prob, predicted = torch.max(probabilities, dim=1)
    
    prob_val = prob.item()
    predicted_idx = predicted.item()
    
    intent = classes[predicted_idx]
    return [{"intent": intent, "probability": str(prob_val)}]

def get_response(msg):
    if not model:
        return "Chatbot model is not trained yet."
    try:
        ints = predict_class(msg, model)
        if not ints:
            return "I'm sorry, I don't have information on that topic yet."
        
        tag = ints[0]['intent']
        if float(ints[0]['probability']) < 0.4:
             return "I'm sorry, I don't have information on that topic yet."

        list_of_intents = intents['intents']
        for i in list_of_intents:
            if(i['tag'] == tag):
                result = random.choice(i['responses'])
                break
        return result
    except Exception as e:
        return "I encountered an error processing your request: " + str(e)
