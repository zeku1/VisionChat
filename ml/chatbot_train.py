import json
import numpy as np
import pickle
import nltk
from nltk.stem import WordNetLemmatizer
import torch
import torch.nn as nn
from torch.utils.data import Dataset, DataLoader
import os

nltk.download('punkt', quiet=True)
nltk.download('punkt_tab', quiet=True)
nltk.download('wordnet', quiet=True)

lemmatizer = WordNetLemmatizer()

class ChatDataset(Dataset):
    def __init__(self, train_x, train_y):
        self.n_samples = len(train_x)
        self.x_data = train_x
        self.y_data = train_y

    def __getitem__(self, index):
        return self.x_data[index], self.y_data[index]

    def __len__(self):
        return self.n_samples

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

def train_chatbot_model(epochs=200):
    words = []
    classes = []
    documents = []
    ignore_words = ['?', '!', '.', ',']

    data_path = os.path.join(os.path.dirname(__file__), '..', 'data', 'intents.json')
    data_file = open(data_path).read()
    intents = json.loads(data_file)

    for intent in intents['intents']:
        for pattern in intent['patterns']:
            w = nltk.word_tokenize(pattern)
            words.extend(w)
            documents.append((w, intent['tag']))
            if intent['tag'] not in classes:
                classes.append(intent['tag'])

    words = [lemmatizer.lemmatize(w.lower()) for w in words if w not in ignore_words]
    words = sorted(list(set(words)))
    classes = sorted(list(set(classes)))

    pickle.dump(words, open(os.path.join(os.path.dirname(__file__), 'words.pkl'), 'wb'))
    pickle.dump(classes, open(os.path.join(os.path.dirname(__file__), 'classes.pkl'), 'wb'))

    training = []
    output_empty = [0] * len(classes)

    for doc in documents:
        bag = []
        pattern_words = doc[0]
        pattern_words = [lemmatizer.lemmatize(word.lower()) for word in pattern_words]
        for w in words:
            bag.append(1) if w in pattern_words else bag.append(0)

        output_row = list(output_empty)
        output_row[classes.index(doc[1])] = 1
        training.append([bag, output_row])

    import random
    random.shuffle(training)

    train_x = np.array([i[0] for i in training], dtype=np.float32)
    train_y = np.array([i[1] for i in training], dtype=np.float32)

    dataset = ChatDataset(train_x, train_y)
    train_loader = DataLoader(dataset=dataset, batch_size=5, shuffle=True, num_workers=0)

    input_size = len(train_x[0])
    hidden_size = 128
    output_size = len(classes)

    model = NeuralNet(input_size, hidden_size, output_size)

    criterion = nn.CrossEntropyLoss()
    optimizer = torch.optim.SGD(model.parameters(), lr=0.01, momentum=0.9, nesterov=True)

    for epoch in range(epochs):
        for (words_bag, labels) in train_loader:
            outputs = model(words_bag)
            loss = criterion(outputs, labels)
            
            optimizer.zero_grad()
            loss.backward()
            optimizer.step()

    data = {
        "model_state": model.state_dict(),
        "input_size": input_size,
        "hidden_size": hidden_size,
        "output_size": output_size,
        "words": words,
        "classes": classes
    }

    torch.save(data, os.path.join(os.path.dirname(__file__), 'chatbot_model.pth'))
    print(f"Chatbot model trained for {epochs} epochs and saved.")

if __name__ == '__main__':
    train_chatbot_model()
