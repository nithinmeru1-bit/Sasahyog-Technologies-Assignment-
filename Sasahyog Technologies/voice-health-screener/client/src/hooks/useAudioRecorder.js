import { useCallback, useEffect, useRef, useState } from 'react'

const useAudioRecorder = ({ onAudioReady } = {}) => {
  const mediaRecorderRef = useRef(null)
  const streamRef = useRef(null)
  const chunksRef = useRef([])

  const [isListening, setIsListening] = useState(false)
  const [error, setError] = useState(null)

  const startRecording = useCallback(async () => {
    try {
      setError(null)

      if (!navigator.mediaDevices) {
        throw new Error(
          'Microphone access is not supported by this browser.'
        )
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      })

      streamRef.current = stream
      chunksRef.current = []

      let mimeType = 'audio/webm;codecs=opus'

      if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = 'audio/webm'
      }

      if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = ''
      }

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream)

      mediaRecorderRef.current = recorder

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data)
        }
      }

      recorder.onerror = () => {
        setError('An error occurred while recording your voice.')
        setIsListening(false)
      }

      recorder.onstop = () => {
        const audioType =
          recorder.mimeType || 'audio/webm'

        const audioBlob = new Blob(
          chunksRef.current,
          {
            type: audioType,
          }
        )

        chunksRef.current = []

        if (streamRef.current) {
          streamRef.current
            .getTracks()
            .forEach((track) => track.stop())

          streamRef.current = null
        }

        if (audioBlob.size > 0 && onAudioReady) {
          onAudioReady(audioBlob)
        }
      }

      recorder.start(250)

      setIsListening(true)
    } catch (err) {
      console.error('Microphone error:', err)

      if (err.name === 'NotAllowedError') {
        setError(
          'Microphone permission was denied. Please allow microphone access.'
        )
      } else if (err.name === 'NotFoundError') {
        setError(
          'No microphone was found on this device.'
        )
      } else {
        setError(
          err.message || 'Unable to access the microphone.'
        )
      }

      setIsListening(false)
    }
  }, [onAudioReady])

  const stopRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current

    if (!recorder) {
      return
    }

    if (recorder.state === 'recording') {
      recorder.stop()
    }

    setIsListening(false)
  }, [])

  const cancelRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current

    if (recorder && recorder.state === 'recording') {
      recorder.ondataavailable = null
      recorder.onstop = null
      recorder.stop()
    }

    chunksRef.current = []

    if (streamRef.current) {
      streamRef.current
        .getTracks()
        .forEach((track) => track.stop())

      streamRef.current = null
    }

    mediaRecorderRef.current = null
    setIsListening(false)
  }, [])

  useEffect(() => {
    return () => {
      const recorder = mediaRecorderRef.current

      if (recorder && recorder.state === 'recording') {
        recorder.stop()
      }

      if (streamRef.current) {
        streamRef.current
          .getTracks()
          .forEach((track) => track.stop())
      }
    }
  }, [])

  return {
    isListening,
    error,
    startRecording,
    stopRecording,
    cancelRecording,
  }
}

export default useAudioRecorder