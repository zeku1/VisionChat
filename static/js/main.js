document.addEventListener('DOMContentLoaded', () => {
    // --- Image Classifier Logic ---
    const dropZone = document.getElementById('drop-zone');
    const fileInput = document.getElementById('file-input');
    const previewContainer = document.getElementById('preview-container');
    const imagePreview = document.getElementById('image-preview');
    const uploadPrompt = document.getElementById('upload-prompt');
    const removeImageBtn = document.getElementById('remove-image');
    const classifyBtn = document.getElementById('classify-btn');
    const btnText = document.getElementById('btn-text');
    const btnSpinner = document.getElementById('btn-spinner');
    const resultContainer = document.getElementById('result-container');
    const resultLabel = document.getElementById('result-label');
    const resultConfidence = document.getElementById('result-confidence');
    const errorContainer = document.getElementById('error-container');

    let selectedFile = null;

    // Drag and drop events
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, preventDefaults, false);
    });

    function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }

    ['dragenter', 'dragover'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => dropZone.classList.add('border-orange-500', 'bg-zinc-800/50'), false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => dropZone.classList.remove('border-orange-500', 'bg-zinc-800/50'), false);
    });

    dropZone.addEventListener('drop', (e) => {
        const dt = e.dataTransfer;
        const files = dt.files;
        handleFiles(files);
    });

    dropZone.addEventListener('click', (e) => {
        if (e.target !== removeImageBtn && !removeImageBtn.contains(e.target)) {
            fileInput.click();
        }
    });

    fileInput.addEventListener('change', function() {
        handleFiles(this.files);
    });

    function handleFiles(files) {
        if (files.length > 0) {
            const file = files[0];
            if (file.type.startsWith('image/')) {
                selectedFile = file;
                const reader = new FileReader();
                reader.readAsDataURL(file);
                reader.onloadend = function() {
                    imagePreview.src = reader.result;
                    uploadPrompt.classList.add('hidden');
                    previewContainer.classList.remove('hidden');
                    classifyBtn.disabled = false;
                    resultContainer.classList.add('hidden');
                    errorContainer.classList.add('hidden');
                }
            }
        }
    }

    removeImageBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        selectedFile = null;
        fileInput.value = '';
        previewContainer.classList.add('hidden');
        uploadPrompt.classList.remove('hidden');
        classifyBtn.disabled = true;
        resultContainer.classList.add('hidden');
        errorContainer.classList.add('hidden');
    });

    classifyBtn.addEventListener('click', async () => {
        if (!selectedFile) return;

        // UI Loading State
        classifyBtn.disabled = true;
        btnText.textContent = 'Processing...';
        btnSpinner.classList.remove('hidden');
        resultContainer.classList.add('hidden');
        errorContainer.classList.add('hidden');

        const formData = new FormData();
        formData.append('image', selectedFile);

        try {
            const response = await fetch('/upload', {
                method: 'POST',
                body: formData
            });
            const data = await response.json();

            if (!response.ok) throw new Error(data.error || 'An error occurred');

            resultLabel.textContent = data.label;
            resultConfidence.textContent = data.confidence;
            resultContainer.classList.remove('hidden');
        } catch (err) {
            errorContainer.textContent = err.message;
            errorContainer.classList.remove('hidden');
        } finally {
            classifyBtn.disabled = false;
            btnText.textContent = 'Classify Image';
            btnSpinner.classList.add('hidden');
        }
    });

    // --- Chatbot Logic ---
    const chatForm = document.getElementById('chat-form');
    const chatInput = document.getElementById('chat-input');
    const chatMessages = document.getElementById('chat-messages');

    function addMessage(message, isUser = false) {
        const msgDiv = document.createElement('div');
        msgDiv.className = `flex ${isUser ? 'justify-end' : 'justify-start'} animate-slide-up`;
        
        const bubble = document.createElement('div');
        bubble.className = `px-5 py-3 max-w-[80%] shadow-md font-medium text-lg ${isUser ? 'bg-orange-600 text-black rounded-2xl rounded-tr-sm shadow-[0_0_10px_rgba(249,115,22,0.3)]' : 'bg-zinc-800 border border-zinc-700 text-zinc-100 rounded-2xl rounded-tl-sm'}`;
        bubble.textContent = message;
        
        msgDiv.appendChild(bubble);
        chatMessages.appendChild(msgDiv);
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    function addTypingIndicator() {
        const msgDiv = document.createElement('div');
        msgDiv.id = 'typing-indicator';
        msgDiv.className = `flex justify-start animate-fade-in`;
        
        const bubble = document.createElement('div');
        bubble.className = `bg-zinc-800 border border-zinc-700 rounded-2xl rounded-tl-sm px-5 py-4 max-w-[80%] shadow-md typing-indicator`;
        bubble.innerHTML = `<span></span><span></span><span></span>`;
        
        msgDiv.appendChild(bubble);
        chatMessages.appendChild(msgDiv);
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    function removeTypingIndicator() {
        const indicator = document.getElementById('typing-indicator');
        if (indicator) {
            indicator.remove();
        }
    }

    chatForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const msg = chatInput.value.trim();
        if (!msg) return;

        addMessage(msg, true);
        chatInput.value = '';
        
        addTypingIndicator();

        try {
            const response = await fetch('/chat', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ message: msg })
            });
            const data = await response.json();
            
            removeTypingIndicator();
            if (!response.ok) throw new Error(data.error || 'Server error');
            
            addMessage(data.response);
        } catch (err) {
            removeTypingIndicator();
            addMessage("System error. Communication failed.");
        }
    });

    // --- Training Dashboard Logic ---
    const visionUploadForm = document.getElementById('vision-upload-form');
    const visionUploadMsg = document.getElementById('vision-upload-msg');
    
    visionUploadForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const label = document.getElementById('vision-label').value.trim();
        const files = document.getElementById('vision-images').files;
        if (!label || files.length === 0) return;
        
        visionUploadMsg.classList.remove('hidden', 'text-red-400', 'text-emerald-400');
        visionUploadMsg.textContent = 'Uploading images...';
        
        let successCount = 0;
        let failCount = 0;
        
        for (let i = 0; i < files.length; i++) {
            const formData = new FormData();
            formData.append('label', label);
            formData.append('image', files[i]);
            try {
                const res = await fetch('/upload_training_image', { method: 'POST', body: formData });
                if (res.ok) successCount++;
                else failCount++;
            } catch (err) {
                failCount++;
            }
        }
        
        visionUploadMsg.classList.add(failCount > 0 ? 'text-orange-400' : 'text-emerald-400');
        visionUploadMsg.textContent = `Uploaded ${successCount} images successfully.` + (failCount > 0 ? ` ${failCount} failed.` : '');
        visionUploadForm.reset();
    });

    const visionTrainForm = document.getElementById('vision-train-form');
    const visionTrainMsg = document.getElementById('vision-train-msg');
    const visionTrainBtn = document.getElementById('btn-vision-train');
    const visionTrainText = document.getElementById('vision-train-text');
    const visionTrainSpinner = document.getElementById('vision-train-spinner');
    
    visionTrainForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const epochs = document.getElementById('vision-epochs').value;
        
        visionTrainBtn.disabled = true;
        visionTrainText.textContent = 'Training Vision Model...';
        visionTrainSpinner.classList.remove('hidden');
        visionTrainMsg.classList.add('hidden');
        
        try {
            const res = await fetch('/train_vision', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ epochs: epochs })
            });
            const data = await res.json();
            
            visionTrainMsg.classList.remove('hidden', 'text-red-400', 'text-emerald-400');
            if (!res.ok) {
                visionTrainMsg.classList.add('text-red-400');
                visionTrainMsg.textContent = data.error || 'Training failed';
            } else {
                visionTrainMsg.classList.add('text-emerald-400');
                visionTrainMsg.textContent = data.message;
            }
        } catch (err) {
            visionTrainMsg.classList.remove('hidden', 'text-emerald-400');
            visionTrainMsg.classList.add('text-red-400');
            visionTrainMsg.textContent = 'Server error during training.';
        } finally {
            visionTrainBtn.disabled = false;
            visionTrainText.textContent = 'Start Vision Training';
            visionTrainSpinner.classList.add('hidden');
        }
    });

    const chatTrainForm = document.getElementById('chat-train-form');
    const chatTrainMsg = document.getElementById('chat-train-msg');
    const chatTrainBtn = document.getElementById('btn-chat-train');
    const chatTrainText = document.getElementById('chat-train-text');
    const chatTrainSpinner = document.getElementById('chat-train-spinner');
    
    chatTrainForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const tag = document.getElementById('chat-tag').value.trim();
        const patterns = document.getElementById('chat-patterns').value.split(',').map(s => s.trim()).filter(s => s);
        const responses = document.getElementById('chat-responses').value.split(',').map(s => s.trim()).filter(s => s);
        const epochs = document.getElementById('chat-epochs').value;
        
        if (!tag || patterns.length === 0 || responses.length === 0) {
            chatTrainMsg.classList.remove('hidden');
            chatTrainMsg.classList.add('text-red-400');
            chatTrainMsg.textContent = 'Please provide valid tag, patterns, and responses.';
            return;
        }
        
        chatTrainBtn.disabled = true;
        chatTrainText.textContent = 'Training Chatbot...';
        chatTrainSpinner.classList.remove('hidden');
        chatTrainMsg.classList.add('hidden');
        
        try {
            const res = await fetch('/train_chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ tag, patterns, responses, epochs })
            });
            const data = await res.json();
            
            chatTrainMsg.classList.remove('hidden', 'text-red-400', 'text-emerald-400');
            if (!res.ok) {
                chatTrainMsg.classList.add('text-red-400');
                chatTrainMsg.textContent = data.error || 'Training failed';
            } else {
                chatTrainMsg.classList.add('text-emerald-400');
                chatTrainMsg.textContent = data.message;
                chatTrainForm.reset();
            }
        } catch (err) {
            chatTrainMsg.classList.remove('hidden', 'text-emerald-400');
            chatTrainMsg.classList.add('text-red-400');
            chatTrainMsg.textContent = 'Server error during training.';
        } finally {
            chatTrainBtn.disabled = false;
            chatTrainText.textContent = 'Append Intent & Train';
            chatTrainSpinner.classList.add('hidden');
        }
    });
});
