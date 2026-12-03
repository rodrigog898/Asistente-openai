import React, { useState, useEffect, useRef } from 'react';
import botImage from './chat.jpg';
import './chatbot.css';

export default function ChatBot() {
  const [messages, setMessages] = useState([{ text: "¡Hola!", sender: "bot" }]);
  const [userMessage, setUserMessage] = useState('');
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showWelcome, setShowWelcome] = useState(true);
  const [config, setConfig] = useState(() => ({
    apiKey: localStorage.getItem('openai_api_key') || '',
    assistantId: localStorage.getItem('openai_assistant_id') || '',
  }));
  const [draftConfig, setDraftConfig] = useState(config);
  const [showConfig, setShowConfig] = useState(!config.apiKey || !config.assistantId);
  const messagesEndRef = useRef(null);

  const isConfigured = Boolean(config.apiKey && config.assistantId);

  const openConfig = () => {
    setDraftConfig(config);
    setShowConfig(true);
  };

  const saveConfig = (event) => {
    event.preventDefault();
    const next = {
      apiKey: draftConfig.apiKey.trim(),
      assistantId: draftConfig.assistantId.trim(),
    };
    localStorage.setItem('openai_api_key', next.apiKey);
    localStorage.setItem('openai_assistant_id', next.assistantId);
    setConfig(next);
    setShowConfig(false);
  };

  const clearConfig = () => {
    localStorage.removeItem('openai_api_key');
    localStorage.removeItem('openai_assistant_id');
    const empty = { apiKey: '', assistantId: '' };
    setConfig(empty);
    setDraftConfig(empty);
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowWelcome(false);
    }, 9000);

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handleInputChange = (event) => {
    setUserMessage(event.target.value);
  };

  const sendMessage = async () => {
    if (userMessage.trim() === '') return;
    if (!isConfigured) {
      openConfig();
      return;
    }

    const newMessage = { text: userMessage, sender: "user" };
    const updatedMessages = [...messages, newMessage];
    setMessages(updatedMessages);
    setUserMessage('');
    setIsLoading(true);

    try {
      const conversation = updatedMessages.map((msg) => ({
        role: msg.sender === 'user' ? 'user' : 'assistant',
        content: msg.text,
      }));

      const response = await fetch('https://api.openai.com/v1/threads/runs', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${config.apiKey}`,
            'Content-Type': 'application/json',
            'OpenAI-Beta': 'assistants=v2',
        },
        body: JSON.stringify({
            assistant_id: config.assistantId,
            thread: {
                messages: conversation,
            },
            stream: true,
        }),
    });

      if (!response.ok) {
        const errorText = response.status === 401
          ? "API key inválida. Revisa la configuración (⚙)."
          : `Error de OpenAI (${response.status}). Revisa la configuración (⚙).`;
        setMessages((prevMessages) => [...prevMessages, { text: errorText, sender: "bot" }]);
        return;
      }

      const reader = response.body.getReader();
      let botResponse = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = new TextDecoder().decode(value);
        const events = chunk.split('\n\n').filter(Boolean);

        for (const event of events) {
          if (event.startsWith('event: thread.message.delta')) {
            const data = JSON.parse(event.split('data: ')[1]);
            const content = data.delta.content;

            if (content && content.length > 0 && content[0].type === 'text') {
              botResponse += content[0].text.value;
              const currentText = botResponse;

              setMessages((prevMessages) => {
                const lastMessage = prevMessages[prevMessages.length - 1];

                if (lastMessage && lastMessage.sender === "bot") {
                  return [
                    ...prevMessages.slice(0, prevMessages.length - 1),
                    { text: currentText, sender: "bot" }
                  ];
                } else {
                  return [
                    ...prevMessages,
                    { text: currentText, sender: "bot" }
                  ];
                }
              });
            }
          }
        }
      }

    } catch (error) {
      console.error('Error al enviar mensaje al chatbot:', error);
      setMessages((prevMessages) => [...prevMessages, { text: "Error al conectar con el servidor", sender: "bot" }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (event) => {
    if (event.key === 'Enter') {
      sendMessage();
    }
  };

  const toggleChat = () => {
    setIsChatOpen(!isChatOpen);
  };

  const closeChat = () => {
    setIsChatOpen(false);
  };

  const renderMessage = (msg, index) => {
    return (
      <div key={index} className={`chat-message ${msg.sender}`}>
        {msg.sender === "bot" && (
          <img src={botImage} alt="Bot Icon" />
        )}
        <div className="chat-bubble">{msg.text}</div>
      </div>
    );
  };

  return (
    <>
      {isChatOpen ? (
        <div className="chatbot-container">
          <div className="chat-window">
            <div className="chat-header">
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <img src={botImage} alt="Bot Icon" loading="lazy" />
                <div>
                  <h3>Asistente Virtual</h3>
                  <div className={`chat-status ${isConfigured ? '' : 'off'}`}>
                    {isConfigured ? 'En línea' : 'Sin configurar'}
                  </div>
                </div>
              </div>
              <div className="header-actions">
                <button className="close-button" onClick={openConfig} title="Configuración">⚙</button>
                <button className="close-button" onClick={closeChat} title="Cerrar">✕</button>
              </div>
            </div>
            {showConfig ? (
              <form className="config-panel" onSubmit={saveConfig}>
                <h4>Configuración</h4>
                <label>
                  API key de OpenAI
                  <input
                    type="password"
                    value={draftConfig.apiKey}
                    onChange={(e) => setDraftConfig({ ...draftConfig, apiKey: e.target.value })}
                    placeholder="sk-..."
                    autoComplete="off"
                    required
                  />
                </label>
                <label>
                  ID del asistente
                  <input
                    type="text"
                    value={draftConfig.assistantId}
                    onChange={(e) => setDraftConfig({ ...draftConfig, assistantId: e.target.value })}
                    placeholder="asst_..."
                    autoComplete="off"
                    required
                  />
                </label>
                <p className="config-note">
                  Se guarda solo en este navegador (localStorage) y se envía directamente a OpenAI.
                </p>
                <div className="config-actions">
                  {isConfigured && (
                    <button type="button" className="secondary" onClick={() => setShowConfig(false)}>
                      Cancelar
                    </button>
                  )}
                  {isConfigured && (
                    <button type="button" className="secondary" onClick={clearConfig}>
                      Borrar
                    </button>
                  )}
                  <button type="submit">Guardar</button>
                </div>
              </form>
            ) : (
            <>
            <div className="chat-body">
              {messages.map((msg, index) => renderMessage(msg, index))}
              {isLoading && (
                <div className="chat-message bot">
                  <img src={botImage} alt="Bot Icon" loading="lazy" />
                  <div className="chat-bubble loading">
                    <span></span><span></span><span></span>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
            <div className="chat-footer">
              <input
                type="text"
                value={userMessage}
                onChange={handleInputChange}
                onKeyPress={handleKeyPress}
                placeholder="Escribe un mensaje ..."
              />
              <button
                onClick={sendMessage}
                disabled={isLoading || userMessage.trim() === ''}
                aria-label="Enviar"
                title="Enviar"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="22" y1="2" x2="11" y2="13" />
                  <polygon points="22 2 15 22 11 13 2 9 22 2" />
                </svg>
              </button>
            </div>
            </>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="chat-icon" onClick={toggleChat}>
            <span>💬</span>
          </div>
          {showWelcome && (
            <div className="welcome-container">
              <div className="welcome-message">
                ¿En qué puedo ayudarle hoy? <span role="img" aria-label="celebrate">🙌</span>
              </div>
            </div>
          )}
        </>
      )}
    </>
  );
}
