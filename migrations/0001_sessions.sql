-- Состояние диалога по каждому чату: на каком вопросе остановились и что уже ответил пользователь.
CREATE TABLE sessions (
  chat_id INTEGER PRIMARY KEY,
  state TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
