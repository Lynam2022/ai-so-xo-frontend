export type ChatRole = 'user' | 'ai';

export interface Message {
  id: string;
  role: ChatRole;
  content: string;
  timestamp: number;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: Message[];
  createdAt: number;
}
