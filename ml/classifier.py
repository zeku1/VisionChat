import torch
import torch.nn as nn
import torchvision.transforms as transforms
from torchvision.models import mobilenet_v2, MobileNet_V2_Weights
from torchvision.datasets import ImageFolder
from torch.utils.data import DataLoader
from PIL import Image
import json
import urllib.request
import os

model = None
labels = None
is_custom = False

# Preprocessing for inference
preprocess = transforms.Compose([
    transforms.Resize(256),
    transforms.CenterCrop(224),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
])

def reload_vision_model():
    global model, labels, is_custom
    
    custom_model_path = os.path.join(os.path.dirname(__file__), 'custom_vision_model.pth')
    custom_labels_path = os.path.join(os.path.dirname(__file__), 'custom_labels.json')
    
    if os.path.exists(custom_model_path) and os.path.exists(custom_labels_path):
        is_custom = True
        with open(custom_labels_path, "r") as f:
            labels = json.load(f)
            
        model = mobilenet_v2()
        num_classes = len(labels)
        model.classifier[1] = nn.Linear(model.last_channel, num_classes)
        model.load_state_dict(torch.load(custom_model_path, weights_only=True))
        model.eval()
        print("Custom vision model loaded successfully.")
    else:
        is_custom = False
        weights = MobileNet_V2_Weights.DEFAULT
        model = mobilenet_v2(weights=weights)
        model.eval()

        LABELS_URL = "https://raw.githubusercontent.com/anishathalye/imagenet-simple-labels/master/imagenet-simple-labels.json"
        labels_path = os.path.join(os.path.dirname(__file__), "imagenet_labels.json")

        if not os.path.exists(labels_path):
            urllib.request.urlretrieve(LABELS_URL, labels_path)

        with open(labels_path, "r") as f:
            labels = json.load(f)
        print("Default ImageNet vision model loaded.")

# Initial load
reload_vision_model()

def predict_image(image_path):
    input_image = Image.open(image_path).convert("RGB")
    input_tensor = preprocess(input_image)
    input_batch = input_tensor.unsqueeze(0)

    with torch.no_grad():
        output = model(input_batch)

    probabilities = torch.nn.functional.softmax(output[0], dim=0)
    top_prob, top_catid = torch.topk(probabilities, 1)
    
    confidence = top_prob.item() * 100
    label = labels[top_catid.item()] if is_custom else labels[top_catid.item()]
    
    return label, confidence

def train_vision_model(data_dir, epochs=5):
    # Prepare data
    train_transforms = transforms.Compose([
        transforms.Resize(256),
        transforms.CenterCrop(224),
        transforms.RandomHorizontalFlip(),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])
    ])
    
    dataset = ImageFolder(data_dir, transform=train_transforms)
    dataloader = DataLoader(dataset, batch_size=4, shuffle=True, num_workers=0)
    
    class_names = dataset.classes
    num_classes = len(class_names)
    
    # Save custom labels
    custom_labels_path = os.path.join(os.path.dirname(__file__), 'custom_labels.json')
    with open(custom_labels_path, 'w') as f:
        json.dump(class_names, f)
        
    # Load base model
    weights = MobileNet_V2_Weights.DEFAULT
    new_model = mobilenet_v2(weights=weights)
    
    # Freeze parameters so we don't backprop through them
    for param in new_model.parameters():
        param.requires_grad = False
        
    # Replace final layer
    new_model.classifier[1] = nn.Linear(new_model.last_channel, num_classes)
    
    criterion = nn.CrossEntropyLoss()
    optimizer = torch.optim.Adam(new_model.classifier.parameters(), lr=0.001)
    
    new_model.train()
    for epoch in range(epochs):
        for inputs, labels in dataloader:
            optimizer.zero_grad()
            outputs = new_model(inputs)
            loss = criterion(outputs, labels)
            loss.backward()
            optimizer.step()
            
    # Save model
    custom_model_path = os.path.join(os.path.dirname(__file__), 'custom_vision_model.pth')
    torch.save(new_model.state_dict(), custom_model_path)
    print(f"Vision model trained for {epochs} epochs on {num_classes} classes.")
