document.addEventListener('DOMContentLoaded', () => {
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

    // --- Manual Train Form ---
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

    // --- JSON Upload Train Form ---
    const chatJsonForm = document.getElementById('chat-json-form');
    const chatJsonMsg = document.getElementById('chat-json-msg');
    const chatJsonBtn = document.getElementById('btn-chat-json');
    const chatJsonText = document.getElementById('chat-json-text');
    const chatJsonSpinner = document.getElementById('chat-json-spinner');

    chatJsonForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fileInput = document.getElementById('chat-json-file');
        const epochs = document.getElementById('chat-json-epochs').value;

        if (fileInput.files.length === 0) return;

        chatJsonBtn.disabled = true;
        chatJsonText.textContent = 'Training Chatbot...';
        chatJsonSpinner.classList.remove('hidden');
        chatJsonMsg.classList.add('hidden');

        const formData = new FormData();
        formData.append('file', fileInput.files[0]);
        formData.append('epochs', epochs);

        try {
            const res = await fetch('/train_chat_file', {
                method: 'POST',
                body: formData
            });
            const data = await res.json();

            chatJsonMsg.classList.remove('hidden', 'text-red-400', 'text-emerald-400');
            if (!res.ok) {
                chatJsonMsg.classList.add('text-red-400');
                chatJsonMsg.textContent = data.error || 'Training failed';
            } else {
                chatJsonMsg.classList.add('text-emerald-400');
                chatJsonMsg.textContent = data.message;
                chatJsonForm.reset();
            }
        } catch (err) {
            chatJsonMsg.classList.remove('hidden', 'text-emerald-400');
            chatJsonMsg.classList.add('text-red-400');
            chatJsonMsg.textContent = 'Server error during training.';
        } finally {
            chatJsonBtn.disabled = false;
            chatJsonText.textContent = 'Upload & Train';
            chatJsonSpinner.classList.add('hidden');
        }
    });
});
