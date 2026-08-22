import React from 'react'

const HealthReport = ({
  report,
  onStartNewCall,
}) => {
  if (!report) {
    return null
  }

  const {
    mainConcern,
    keySymptoms = [],
    duration,
    severity,
    relatedSymptoms = [],
    followUp = [],
    informationCollected,
    missingInformation = [],
  } = report

  return (
    <div className="health-report">
      <div className="report-header">
        <div>
          <span className="report-label">
            HEALTH SCREENING
          </span>

          <h2>Health Screening Report</h2>

          <p>
            Summary based on the information collected during
            your call.
          </p>
        </div>

        <div className="report-icon">
          🩺
        </div>
      </div>

      <div className="report-summary">
        <div className="report-card">
          <span className="report-card-label">
            Main Concern
          </span>

          <strong>
            {mainConcern || 'Not provided'}
          </strong>
        </div>

        <div className="report-card">
          <span className="report-card-label">
            Duration
          </span>

          <strong>
            {duration || 'Not provided'}
          </strong>
        </div>

        <div className="report-card">
          <span className="report-card-label">
            Severity
          </span>

          <strong>
            {severity || 'Not provided'}
          </strong>
        </div>
      </div>

      <div className="report-section">
        <h3>Key Symptoms</h3>

        {keySymptoms.length > 0 ? (
          <ul>
            {keySymptoms.map((symptom, index) => (
              <li key={index}>
                {symptom}
              </li>
            ))}
          </ul>
        ) : (
          <p className="not-available">
            No specific symptoms were recorded.
          </p>
        )}
      </div>

      <div className="report-section">
        <h3>Related Symptoms</h3>

        {relatedSymptoms.length > 0 ? (
          <ul>
            {relatedSymptoms.map((symptom, index) => (
              <li key={index}>
                {symptom}
              </li>
            ))}
          </ul>
        ) : (
          <p className="not-available">
            No related symptoms were reported.
          </p>
        )}
      </div>

      {informationCollected && (
        <div className="report-section">
          <h3>Information Collected</h3>

          <p>
            {informationCollected}
          </p>
        </div>
      )}

      {missingInformation.length > 0 && (
        <div className="report-section incomplete-section">
          <h3>Information Not Collected</h3>

          <ul>
            {missingInformation.map((item, index) => (
              <li key={index}>
                {item}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="report-section follow-up-section">
        <h3>Follow-up</h3>

        {followUp.length > 0 ? (
          <ul>
            {followUp.map((item, index) => (
              <li key={index}>
                {item}
              </li>
            ))}
          </ul>
        ) : (
          <p>
            No specific follow-up items were identified from
            the collected information.
          </p>
        )}
      </div>

      <div className="medical-disclaimer">
        <strong>Important:</strong>

        <p>
          This report summarizes information provided during the
          screening conversation. It is not a medical diagnosis
          and should not replace advice from a qualified
          healthcare professional.
        </p>
      </div>

      {onStartNewCall && (
        <button
          type="button"
          className="new-call-button"
          onClick={onStartNewCall}
        >
          Start New Call
        </button>
      )}
    </div>
  )
}

export default HealthReport