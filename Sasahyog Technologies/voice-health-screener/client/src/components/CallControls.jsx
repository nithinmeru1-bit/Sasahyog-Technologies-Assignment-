import React from "react";

const CallControls = ({
  onStart,
  onEnd,
  isActive,
  isRecording,
  disabled,
}) => {
  return (
    <div className="call-controls">
      {!isActive ? (
        <button
          type="button"
          className="start-call-button"
          onClick={onStart}
          disabled={disabled}
        >
          🎙️ Start Interview
        </button>
      ) : (
        <button
          type="button"
          className="end-call-button"
          onClick={onEnd}
        >
          ☎ End Interview
        </button>
      )}

      {isActive && (
        <div className="recording-status">
          <span
            className={
              isRecording
                ? "recording-dot active"
                : "recording-dot"
            }
          ></span>

          {isRecording
            ? "Listening..."
            : "AI Interview Active"}
        </div>
      )}
    </div>
  );
};

export default CallControls;