import { useState, useRef, useEffect } from 'react';
import { ChatMessage } from '@poker/shared';

interface ChatBoxProps {
  messages: ChatMessage[];
  onSend: (content: string) => void;
}

export function ChatBox({ messages, onSend }: ChatBoxProps) {
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = () => {
    if (!input.trim()) return;
    onSend(input.trim());
    setInput('');
  };

  return (
    <div className="bg-gray-800/90 backdrop-blur rounded-xl flex flex-col h-48">
      <div className="flex-1 overflow-y-auto p-3 space-y-1 text-sm">
        {messages.map((msg, i) => (
          <div key={i}>
            <span className="text-green-400 font-medium">{msg.senderNickname}: </span>
            <span className="text-gray-300">{msg.content}</span>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
      <div className="flex border-t border-gray-700">
        <input
          type="text"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleSend()}
          placeholder="输入消息..."
          className="flex-1 bg-transparent text-white px-3 py-2 text-sm outline-none"
          maxLength={200}
        />
        <button
          onClick={handleSend}
          className="px-4 text-green-400 hover:text-green-300 text-sm font-medium"
        >
          发送
        </button>
      </div>
    </div>
  );
}
