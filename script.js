 // PRMessenger Client-Side JavaScript
 let socket = null;
 let currentUser = null;
 let currentRoomCode = null;
 let isRecording = false;
 let mediaRecorder = null;
 // Initialize the application
 document.addEventListener('DOMContentLoaded', function() {
 initializeApp();
 setupEventListeners();
 generateRoomCode();
 });
 function initializeApp() {
 console.log('PRMessenger initialized');
 showLandingPage();
}
 function setupEventListeners() {
    document.getElementById('create-room-form').addEventListener('submit', handleCreateRoom);
    document.getElementById('join-room-form').addEventListener('submit', handleJoinRoom);
    
    const messageInput = document.getElementById('message-input');
    messageInput.addEventListener('keypress', handleMessageKeyPress);
    messageInput.addEventListener('input', handleTypingIndicator);
 }
 // Page navigation
 function showLandingPage() {
    hideAllPages();
    document.getElementById('landing-page').classList.add('active');
 }
 function showCreateRoom() {
    hideAllPages();
    document.getElementById('create-room-page').classList.add('active');
    generateRoomCode();
 }
 function showChatPage() {
    hideAllPages();
    document.getElementById('chat-page').classList.add('active');
 }
 function hideAllPages() {
    document.querySelectorAll('.page').forEach(page => {
        page.classList.remove('active');
    });
 }
 // Room code generation
 function generateRoomCode() {
    const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 6; i++) {
        result += characters.charAt(Math.floor(Math.random() * characters.length));
    }
    document.getElementById('generated-code').textContent = result;
    return result;
 }
 // Room management
 function handleCreateRoom(e) {
    e.preventDefault();
    const username = document.getElementById('creator-username').value.trim();
    const roomCode = document.getElementById('generated-code').textContent;
    
    if (!username || username.length < 2) {
        alert('Please enter a valid username (2-20 characters)');
        return;
    }
    
    joinRoom(username, roomCode);
 }
 function joinRoom(username, roomCode) {
    currentUser = username;
    currentRoomCode = roomCode;
    
    // Initialize socket connection
    socket = io();
    
    socket.on('connect', () => {
        console.log('Connected to server');
        socket.emit('join-room', { roomCode, username });
    });
    
    socket.on('user-joined', (data) => {
        addSystemMessage(data.message);
    });
    
    socket.on('user-left', (data) => {
        addSystemMessage(data.message);
    });
    
    socket.on('receive-message', (data) => {
        addMessage(data);
    });
    
    socket.on('room-users', (users) => {
        updateUsersList(users);
    });
    
    socket.on('user-typing', (data) => {
        showTypingIndicator(data);
    });
    
    showChatPage();
    document.getElementById('current-room-code').textContent = roomCode;
 }
 // Message handling
 function handleMessageKeyPress(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
    }
 }
 function sendMessage() {
    const messageInput = document.getElementById('message-input');
    const message = messageInput.value.trim();
    
    if (!message || !socket) return;
    
    const messageData = {
        message,
        roomCode: currentRoomCode,
        username: currentUser,
        type: 'text'
    };
    
    socket.emit('send-message', messageData);
    messageInput.value = '';
 }
 function addMessage(data) {
    const messagesContainer = document.getElementById('messages-container');
    const messageDiv = document.createElement('div');
    
    const isOwnMessage = data.username === currentUser;
    messageDiv.className = `message ${isOwnMessage ? 'own' : ''}`;
    
    messageDiv.innerHTML = `
        <div>
            <span>${escapeHtml(data.username)}</span>
            <span>${formatTimestamp(data.timestamp)}</span>
        </div>
        <div>
            ${escapeHtml(data.message)}
        </div>
    `;
    
    messagesContainer.appendChild(messageDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
 }
 // File handling
 function handleFileSelect(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    if (file.size > 10 * 1024 * 1024) {
        alert('File size must be less than 10MB');
        return;
    }
    
    uploadFile(file);
 }
 async function uploadFile(file) {
    const formData = new FormData();
    formData.append('file', file);
    
    try {
        const response = await fetch('/upload', {
            method: 'POST',
            body: formData
        });
        
        const result = await response.json();
        
        if (result.success) {
            const messageType = file.type.startsWith('image/') ? 'image' : 'file';
            
            const messageData = {
                message: '',
                roomCode: currentRoomCode,
                username: currentUser,
                type: messageType,
                fileData: result
            };
            
            socket.emit('send-message', messageData);
        }
    } catch (error) {
        console.error('File upload error:', error);
        alert('Failed to upload file');
    }
 }
 // Voice recording
 function toggleVoiceRecording() {
    if (!isRecording) {
        startVoiceRecording();
    } else {
        stopVoiceRecording();
    }
 }
 async function startVoiceRecording() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaRecorder = new MediaRecorder(stream);
        
        const audioChunks = [];
        
        mediaRecorder.ondataavailable = (event) => {
            audioChunks.push(event.data);
        };
        
        mediaRecorder.onstop = async () => {
            const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
            const audioFile = new File([audioBlob], 'voice-message.webm', { type: 'audio/webm' });
            
            stream.getTracks().forEach(track => track.stop());
            await uploadFile(audioFile);
        };
        
        mediaRecorder.start();
        isRecording = true;
        
        document.getElementById('voice-btn').classList.add('recording');
    } catch (error) {
        console.error('Voice recording error:', error);
        alert('Could not access microphone');
    }
 }
 function stopVoiceRecording() {
if (mediaRecorder && isRecording) {
 mediaRecorder.stop();
 isRecording = false;
 document.getElementById('voice-btn').classList.remove('recording');
 }
 }
 // Utility functions
 function updateUsersList(users) {
 document.getElementById('user-count').textContent = `${users.length} user${users.length !== 1 ? 's' : ''}`;
 }
 function formatTimestamp(timestamp) {
 const date = new Date(timestamp);
 return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
 }
 function escapeHtml(text) {
 const div = document.createElement('div');
 div.textContent = text;
 return div.innerHTML;
 }
 // Additional helper functions to avoid runtime errors
 function handleJoinRoom(e) {
    e.preventDefault();
    const form = e.target;
    const usernameInput = document.getElementById('join-username') || form.querySelector('#join-username') || form.querySelector('input[name="username"]');
    const roomCodeInput = document.getElementById('join-room-code') || form.querySelector('#join-room-code') || form.querySelector('input[name="roomCode"]') || form.querySelector('input[name="room-code"]');
    const username = usernameInput && usernameInput.value ? usernameInput.value.trim() : '';
    const roomCode = roomCodeInput && roomCodeInput.value ? roomCodeInput.value.trim().toUpperCase() : '';
    if (!username || username.length < 2) {
        alert('Please enter a valid username (2-20 characters)');
        return;
    }
    if (!roomCode || roomCode.length !== 6) {
        alert('Please enter a valid 6-character room code');
        return;
    }
    joinRoom(username, roomCode);
 }
 function handleTypingIndicator() {
    if (!socket || !currentRoomCode || !currentUser) return;
    socket.emit('typing', { roomCode: currentRoomCode, username: currentUser });
 }
 function addSystemMessage(message) {
    const messagesContainer = document.getElementById('messages-container');
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message system';
    messageDiv.textContent = message;
    messagesContainer.appendChild(messageDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
 }
 function showTypingIndicator(data) {
    const indicator = document.getElementById('typing-indicator');
    if (!indicator) return;
    indicator.textContent = `${data.username} is typing...`;
    clearTimeout(indicator._timeout);
    indicator.style.visibility = 'visible';
    indicator._timeout = setTimeout(() => {
        indicator.style.visibility = 'hidden';
        indicator.textContent = '';
    }, 1500);
 }
 // Service Worker registration for PWA
 if ('serviceWorker' in navigator) {
 window.addEventListener('load', () => {
 navigator.serviceWorker.register('/sw.js');
 });
 }