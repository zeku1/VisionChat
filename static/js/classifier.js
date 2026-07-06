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
});
