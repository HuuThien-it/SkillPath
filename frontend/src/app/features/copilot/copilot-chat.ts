export interface ChatTurn { question: string; answer: string; }
export const CHAT_QUESTION_LIMIT = 600;
export function chatHistory(turns: readonly ChatTurn[]): ChatTurn[] {
  return turns.filter(t => t.question.trim() && t.answer.trim()).slice(-3)
    .map(t => ({question: t.question.slice(0, CHAT_QUESTION_LIMIT), answer: t.answer.slice(0, 1600)}));
}
export function validChatQuestion(text: string): boolean {
  return text.length <= CHAT_QUESTION_LIMIT && !!text.trim();
}
