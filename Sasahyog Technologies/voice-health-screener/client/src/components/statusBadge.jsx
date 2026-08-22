import React from "react";

const statusBadge = ({ status = "idle" }) => {
  const statusConfig = {
    idle: {
      label: "Ready",
      className: "status-idle",
    },
    connecting: {
      label: "Connecting...",
      className: "status-connecting",
    },
    active: {
      label: "Call Active",
      className: "status-active",
    },
    listening: {
      label: "Listening...",
      className: "status-listening",
    },
    processing: {
      label: "Processing...",
      className: "status-processing",
    },
    speaking: {
      label: "AI Speaking",
      className: "status-speaking",
    },
    ended: {
      label: "Call Ended",
      className: "status-ended",
    },
    error: {
      label: "Error",
      className: "status-error",
    },
  };

  const currentStatus = statusConfig[status] || statusConfig.idle;

  return (
    <div className={`status-badge ${currentStatus.className}`}>
      <span className="status-dot"></span>
      <span>{currentStatus.label}</span>
    </div>
  );
};

export default statusBadge;