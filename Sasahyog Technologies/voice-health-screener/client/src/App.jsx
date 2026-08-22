import React, { useCallback, useEffect, useRef, useState } from "react";

import CallControls from "./components/CallControls";
import Transcript from "./components/Transcript";
import HealthReport from "./components/HealthReport";
import statusBadge from "./components/statusBadge";

import "./App.css";

const App = () => {
  const [callStatus, setCallStatus] = useState("idle");
  const [messages, setMessages] = useState([]);
  const [healthReport, setHealthReport] = useState(null);
  const [error, setError] = useState("");

  const [isInterviewActive, setIsInterviewActive] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const recognitionRef = useRef(null);
  const conversationRef = useRef([]);
  const currentQuestionRef = useRef(0);

  const interviewQuestions = [
    "Could you please tell me your name?",

    "What is the main health concern or symptom you are experiencing?",

    "How long have you been experiencing this problem?",

    "How severe is the problem? You can describe it as mild, moderate, or severe, or give me a number from one to ten.",

    "Are you experiencing any other symptoms along with this?",

    "Is there anything else about your health or symptoms that you think I should know?"
  ];

  const addMessage = useCallback((role, text) => {
    if (!text || !text.trim()) {
      return;
    }

    const message = {
      id: Date.now() + Math.random(),
      role,
      text: text.trim(),
      timestamp: new Date().toISOString(),
    };

    conversationRef.current = [
      ...conversationRef.current,
      message,
    ];

    setMessages((previous) => [
      ...previous,
      message,
    ]);
  }, []);

  const speak = useCallback(
    (text, onComplete) => {
      if (!text) {
        return;
      }

      if (!window.speechSynthesis) {
        if (onComplete) {
          onComplete();
        }
        return;
      }

      window.speechSynthesis.cancel();

      const utterance =
        new SpeechSynthesisUtterance(text);

      utterance.lang = "en-IN";
      utterance.rate = 0.95;
      utterance.pitch = 1;

      utterance.onstart = () => {
        setIsSpeaking(true);
        setCallStatus("speaking");
      };

      utterance.onend = () => {
        setIsSpeaking(false);

        if (onComplete) {
          onComplete();
        }
      };

      utterance.onerror = () => {
        setIsSpeaking(false);

        if (onComplete) {
          onComplete();
        }
      };

      window.speechSynthesis.speak(utterance);
    },
    []
  );

  const startListening = useCallback(() => {
    if (!recognitionRef.current) {
      setError(
        "Speech recognition is not supported in this browser. Please use Google Chrome."
      );
      return;
    }

    try {
      recognitionRef.current.start();
    } catch (err) {
      console.log("Recognition already running.");
    }
  }, []);

  const askQuestion = useCallback(
    (question) => {
      if (!question) {
        return;
      }

      addMessage("assistant", question);

      speak(question, () => {
        if (!isInterviewActive) {
          return;
        }

        setCallStatus("listening");

        setTimeout(() => {
          startListening();
        }, 300);
      });
    },
    [
      addMessage,
      speak,
      startListening,
      isInterviewActive,
    ]
  );

  const generateAIResponse = useCallback(
    (userText) => {
      const text = userText.toLowerCase();

      let response = "";

      /*
       * Basic adaptive responses.
       * This can later be replaced with an LLM API call.
       */

      if (
        text.includes("hello") ||
        text.includes("hi") ||
        text.includes("hey")
      ) {
        response =
          "Hello. Thank you for joining the health screening. Let us continue with the interview.";
      } else if (
        text.includes("don't know") ||
        text.includes("not sure") ||
        text.length < 3
      ) {
        response =
          "That's okay. If you're not sure, you can give me your best estimate.";
      } else if (
        text.includes("chest pain") ||
        text.includes("difficulty breathing") ||
        text.includes("shortness of breath")
      ) {
        response =
          "Thank you for telling me. Those symptoms can be important, so they should be discussed with a qualified healthcare professional promptly.";
      } else if (
        text.includes("severe") ||
        text.includes("very painful") ||
        text.includes("10 out of 10")
      ) {
        response =
          "I understand that the symptoms are severe. Thank you for explaining that.";
      } else {
        response =
          "Thank you for sharing that information. I understand.";
      }

      return response;
    },
    []
  );

  const handleUserAnswer = useCallback(
    (userText) => {
      if (!userText || !userText.trim()) {
        return;
      }

      const cleanText = userText.trim();

      addMessage("user", cleanText);

      setCallStatus("processing");

      const aiResponse = generateAIResponse(cleanText);

      setTimeout(() => {
        addMessage("assistant", aiResponse);

        speak(aiResponse, () => {
          if (!isInterviewActive) {
            return;
          }

          currentQuestionRef.current += 1;

          const nextQuestion =
            interviewQuestions[
              currentQuestionRef.current
            ];

          if (nextQuestion) {
            setTimeout(() => {
              askQuestion(nextQuestion);
            }, 500);
          } else {
            const finalMessage =
              "Thank you. I have collected the basic information I need. You can end the call now, and I will prepare your health screening report.";

            addMessage(
              "assistant",
              finalMessage
            );

            speak(finalMessage, () => {
              setCallStatus("listening");
            });
          }
        });
      }, 500);
    },
    [
      addMessage,
      generateAIResponse,
      speak,
      isInterviewActive,
      askQuestion,
    ]
  );

  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setError(
        "Speech recognition is not available. Please use Google Chrome."
      );
      return;
    }

    const recognition = new SpeechRecognition();

    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = "en-IN";

    recognition.onstart = () => {
      setIsListening(true);
      setCallStatus("listening");
    };

    recognition.onresult = (event) => {
      const result =
        event.results[
          event.results.length - 1
        ];

      const transcript =
        result[0]?.transcript || "";

      setIsListening(false);

      if (transcript.trim()) {
        handleUserAnswer(transcript);
      } else {
        setCallStatus("listening");
      }
    };

    recognition.onerror = (event) => {
      console.error(
        "Speech recognition error:",
        event.error
      );

      setIsListening(false);

      if (event.error === "no-speech") {
        setCallStatus("listening");
        return;
      }

      if (event.error === "not-allowed") {
        setError(
          "Microphone permission was denied. Please allow microphone access."
        );

        setCallStatus("error");
        return;
      }

      setCallStatus("listening");
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;

    return () => {
      try {
        recognition.stop();
      } catch (err) {
        console.log(err);
      }
    };
  }, [handleUserAnswer]);

  const startCall = useCallback(() => {
    setError("");
    setMessages([]);
    setHealthReport(null);

    conversationRef.current = [];
    currentQuestionRef.current = 0;

    setIsInterviewActive(true);
    setCallStatus("connecting");

    const greeting =
      "Hello! I am your AI health screening assistant. I will ask you a few basic health questions. Please answer naturally, just like you would during a health intake call. This is not a medical diagnosis.";

    addMessage("assistant", greeting);

    speak(greeting, () => {
      if (!isInterviewActive) {
        return;
      }

      setTimeout(() => {
        const firstQuestion =
          interviewQuestions[0];

        askQuestion(firstQuestion);
      }, 500);
    });
  }, [
    addMessage,
    speak,
    askQuestion,
    isInterviewActive,
  ]);

  const createHealthReport = useCallback(() => {
    const conversation =
      conversationRef.current;

    const userMessages = conversation.filter(
      (message) => message.role === "user"
    );

    const allUserText = userMessages
      .map((message) => message.text)
      .join(" ");

    const text = allUserText.toLowerCase();

    let name = "Not provided";
    let mainConcern = "Not provided";
    let duration = "Not provided";
    let severity = "Not provided";

    const symptoms = [];
    const relatedSymptoms = [];

    if (userMessages[0]) {
      name = userMessages[0].text;
    }

    if (text.includes("headache")) {
      mainConcern = "Headache";
      symptoms.push("Headache");
    } else if (text.includes("fever")) {
      mainConcern = "Fever";
      symptoms.push("Fever");
    } else if (text.includes("cough")) {
      mainConcern = "Cough";
      symptoms.push("Cough");
    } else if (text.includes("cold")) {
      mainConcern = "Cold";
      symptoms.push("Cold");
    } else if (text.includes("stomach")) {
      mainConcern = "Stomach discomfort";
      symptoms.push("Stomach discomfort");
    } else if (text.includes("chest pain")) {
      mainConcern = "Chest pain";
      symptoms.push("Chest pain");
    } else if (text.includes("pain")) {
      mainConcern = "Pain";
      symptoms.push("Pain");
    }

    if (text.includes("today")) {
      duration = "Started today";
    } else if (text.includes("yesterday")) {
      duration = "Since yesterday";
    } else if (text.includes("week")) {
      duration = "Approximately one week";
    } else if (text.includes("month")) {
      duration = "Approximately one month";
    } else if (text.includes("day")) {
      duration = "Several days";
    }

    if (
      text.includes("severe") ||
      text.includes("10 out of 10")
    ) {
      severity = "Severe";
    } else if (
      text.includes("moderate") ||
      text.includes("5 out of 10") ||
      text.includes("6 out of 10") ||
      text.includes("7 out of 10")
    ) {
      severity = "Moderate";
    } else if (
      text.includes("mild") ||
      text.includes("2 out of 10") ||
      text.includes("3 out of 10") ||
      text.includes("4 out of 10")
    ) {
      severity = "Mild";
    }

    if (text.includes("nausea")) {
      relatedSymptoms.push("Nausea");
    }

    if (text.includes("vomit")) {
      relatedSymptoms.push("Vomiting");
    }

    if (text.includes("dizziness")) {
      relatedSymptoms.push("Dizziness");
    }

    if (text.includes("fatigue")) {
      relatedSymptoms.push("Fatigue");
    }

    if (text.includes("breathing")) {
      relatedSymptoms.push("Breathing difficulty");
    }

    let riskLevel = "Low";

    if (
      text.includes("chest pain") ||
      text.includes("difficulty breathing") ||
      text.includes("shortness of breath")
    ) {
      riskLevel = "High";
    } else if (
      severity === "Moderate" ||
      severity === "Severe"
    ) {
      riskLevel = "Medium";
    }

    return {
      name,
      mainConcern,
      symptoms,
      duration,
      severity,
      relatedSymptoms,
      riskLevel,
      followUp:
        riskLevel === "High"
          ? "The conversation included symptoms that may require prompt medical evaluation."
          : "Consider discussing persistent or worsening symptoms with a qualified healthcare professional.",
      summary:
        userMessages.length === 0
          ? "No health information was collected."
          : `The AI health screening collected ${userMessages.length} response${
              userMessages.length === 1
                ? ""
                : "s"
            }.`,
    };
  }, []);

  const endCall = useCallback(() => {
    setIsInterviewActive(false);

    setIsListening(false);
    setIsSpeaking(false);

    try {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    } catch (err) {
      console.log(err);
    }

    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }

    const report = createHealthReport();

    setHealthReport(report);
    setCallStatus("ended");
  }, [createHealthReport]);

  return (
    <div className="app">
      <header className="app-header">
        <div>
          <h1>AI Health Screener</h1>

          <p>
            Conversational AI health screening interview
          </p>
        </div>

        <statusBadge status={callStatus} />
      </header>

      <main className="app-main">
        {error && (
          <div className="error-message">
            {error}
          </div>
        )}

        <section className="call-section">
          <div className="call-card">
            <div className="call-card-header">
              <div>
                <h2>Health Interview</h2>

                <p>
                  Speak naturally with the AI health
                  assistant.
                </p>
              </div>
            </div>

            <CallControls
              onStart={startCall}
              onEnd={endCall}
              isActive={isInterviewActive}
              isRecording={isListening}
              disabled={false}
            />

            {isInterviewActive && (
              <div className="voice-indicator">
                <div className="voice-circle">
                  <span></span>
                  <span></span>
                  <span></span>
                  <span></span>
                </div>

                <p>
                  {isSpeaking
                    ? "AI is speaking..."
                    : isListening
                    ? "Listening to you..."
                    : callStatus ===
                      "processing"
                    ? "AI is thinking..."
                    : "Preparing response..."}
                </p>
              </div>
            )}
          </div>
        </section>

        <section className="conversation-section">
          <Transcript
            messages={messages}
            transcript={messages}
          />
        </section>

        {healthReport && (
          <section className="report-section">
            <HealthReport
              report={healthReport}
            />
          </section>
        )}
      </main>

      <footer className="app-footer">
        <p>
          This AI screening is for informational purposes
          only and is not a medical diagnosis.
        </p>
      </footer>
    </div>
  );
};

export default App;