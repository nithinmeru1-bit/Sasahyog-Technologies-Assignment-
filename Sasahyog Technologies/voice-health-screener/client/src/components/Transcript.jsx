import React from "react";

const Transcript = ({ messages = [], transcript = [] }) => {
  const conversation =
    messages.length > 0 ? messages : transcript;

  return (
    <div className="transcript">
      <div className="transcript-header">
        <h2>Conversation</h2>
      </div>

      <div className="transcript-body">
        {conversation.length === 0 ? (
          <div className="empty-transcript">
            <p>
              Start a call to begin the conversation.
            </p>
          </div>
        ) : (
          conversation.map((message, index) => {
            const role = message.role || "assistant";

            const text =
              message.text ||
              message.content ||
              message.message ||
              "";

            const isUser =
              role === "user" ||
              role === "User" ||
              role === "human";

            return (
              <div
                key={message.id || index}
                className={
                  isUser
                    ? "transcript-message user-message"
                    : "transcript-message ai-message"
                }
              >
                <div className="message-avatar">
                  {isUser ? "You" : "AI"}
                </div>

                <div className="message-content">
                  <div className="message-role">
                    {isUser ? "You" : "AI Health Agent"}
                  </div>

                  <div className="message-text">
                    {text}
                  </div>

                  {message.timestamp && (
                    <div className="message-time">
                      {new Date(
                        message.timestamp
                      ).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default Transcript;