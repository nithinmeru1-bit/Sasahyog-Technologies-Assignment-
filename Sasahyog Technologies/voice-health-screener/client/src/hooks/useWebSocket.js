import { useCallback, useEffect, useRef, useState } from 'react'

const getWebSocketUrl = () => {
  const configuredUrl = import.meta.env.VITE_WS_URL

  if (configuredUrl) {
    return configuredUrl
  }

  const protocol =
    window.location.protocol === 'https:'
      ? 'wss:'
      : 'ws:'

  return `${protocol}//${window.location.host}/ws`
}

const useWebSocket = ({
  onMessage,
  onAudio,
  onReport,
  onCallStarted,
  onCallEnded,
  onError,
} = {}) => {
  const socketRef = useRef(null)
  const reconnectTimeoutRef = useRef(null)
  const shouldReconnectRef = useRef(true)

  const [isConnected, setIsConnected] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState(null)

  const connect = useCallback(() => {
    return new Promise((resolve, reject) => {
      try {
        if (
          socketRef.current &&
          socketRef.current.readyState === WebSocket.OPEN
        ) {
          resolve(socketRef.current)
          return
        }

        shouldReconnectRef.current = true
        setError(null)

        const wsUrl = getWebSocketUrl()

        const socket = new WebSocket(wsUrl)

        socket.binaryType = 'arraybuffer'

        socket.onopen = () => {
          console.log('WebSocket connected')

          socketRef.current = socket
          setIsConnected(true)
          setError(null)

          resolve(socket)
        }

        socket.onmessage = async (event) => {
          try {
            if (event.data instanceof ArrayBuffer) {
              if (onAudio) {
                onAudio(event.data)
              }

              return
            }

            if (event.data instanceof Blob) {
              const audioBuffer =
                await event.data.arrayBuffer()

              if (onAudio) {
                onAudio(audioBuffer)
              }

              return
            }

            const data = JSON.parse(event.data)

            console.log('WebSocket message:', data)

            switch (data.type) {
              case 'connected':
                setIsProcessing(false)

                break

              case 'call_started':
                setIsProcessing(false)

                if (onCallStarted) {
                  onCallStarted(data)
                }

                if (onMessage && data.message) {
                  onMessage(data.message)
                }

                break

              case 'transcript':
                setIsProcessing(false)

                if (onMessage && data.message) {
                  onMessage(data.message)
                }

                break

              case 'ai_message':
                setIsProcessing(false)

                if (onMessage && data.message) {
                  onMessage(data.message)
                }

                break

              case 'processing':
                setIsProcessing(true)

                break

              case 'audio':
                setIsProcessing(false)

                if (data.audio) {
                  try {
                    const binaryString = window.atob(
                      data.audio
                    )

                    const bytes = new Uint8Array(
                      binaryString.length
                    )

                    for (
                      let index = 0;
                      index < binaryString.length;
                      index += 1
                    ) {
                      bytes[index] =
                        binaryString.charCodeAt(index)
                    }

                    if (onAudio) {
                      onAudio(bytes.buffer)
                    }
                  } catch (audioError) {
                    console.error(
                      'Unable to decode audio:',
                      audioError
                    )
                  }
                }

                break

              case 'report':
                setIsProcessing(false)

                if (onReport) {
                  onReport(data.report)
                }

                break

              case 'call_ended':
                setIsProcessing(false)

                if (onCallEnded) {
                  onCallEnded(data)
                }

                break

              case 'error':
                setIsProcessing(false)

                setError(
                  data.message ||
                    'Something went wrong.'
                )

                if (onError) {
                  onError(
                    data.message ||
                      'Something went wrong.'
                  )
                }

                break

              default:
                console.warn(
                  'Unknown WebSocket message:',
                  data
                )

                if (onMessage && data.message) {
                  onMessage(data.message)
                }
            }
          } catch (err) {
            console.error(
              'WebSocket message error:',
              err
            )

            setError(
              'Unable to process server response.'
            )
          }
        }

        socket.onerror = (event) => {
          console.error(
            'WebSocket error:',
            event
          )

          setError(
            'Unable to connect to the voice server.'
          )

          setIsConnected(false)

          if (onError) {
            onError(
              'Unable to connect to the voice server.'
            )
          }

          reject(
            new Error(
              'WebSocket connection failed.'
            )
          )
        }

        socket.onclose = () => {
          console.log('WebSocket disconnected')

          setIsConnected(false)
          setIsProcessing(false)

          if (
            shouldReconnectRef.current
          ) {
            reconnectTimeoutRef.current =
              setTimeout(() => {
                connect().catch(() => {})
              }, 3000)
          }
        }
      } catch (err) {
        console.error(
          'WebSocket connection error:',
          err
        )

        setError(
          err.message ||
            'Unable to connect to server.'
        )

        reject(err)
      }
    })
  }, [
    onMessage,
    onAudio,
    onReport,
    onCallStarted,
    onCallEnded,
    onError,
  ])

  const disconnect = useCallback(() => {
    shouldReconnectRef.current = false

    if (reconnectTimeoutRef.current) {
      clearTimeout(
        reconnectTimeoutRef.current
      )

      reconnectTimeoutRef.current = null
    }

    if (socketRef.current) {
      socketRef.current.close()
      socketRef.current = null
    }

    setIsConnected(false)
    setIsProcessing(false)
  }, [])

  const sendMessage = useCallback(
    (message) => {
      const socket = socketRef.current

      if (
        !socket ||
        socket.readyState !== WebSocket.OPEN
      ) {
        setError(
          'WebSocket is not connected.'
        )

        return false
      }

      try {
        socket.send(
          JSON.stringify(message)
        )

        return true
      } catch (err) {
        console.error(
          'Unable to send message:',
          err
        )

        setError(
          'Unable to send message to server.'
        )

        return false
      }
    },
    []
  )

  const sendAudio = useCallback(
    (audioBlob) => {
      const socket = socketRef.current

      if (
        !socket ||
        socket.readyState !== WebSocket.OPEN
      ) {
        setError(
          'WebSocket is not connected.'
        )

        return false
      }

      try {
        setIsProcessing(true)

        socket.send(audioBlob)

        return true
      } catch (err) {
        console.error(
          'Unable to send audio:',
          err
        )

        setIsProcessing(false)

        setError(
          'Unable to send audio to server.'
        )

        return false
      }
    },
    []
  )

  const startCall = useCallback(async () => {
    try {
      const socket = await connect()

      if (
        socket &&
        socket.readyState === WebSocket.OPEN
      ) {
        sendMessage({
          type: 'start_call',
        })

        return true
      }

      return false
    } catch (err) {
      console.error(
        'Unable to start call:',
        err
      )

      return false
    }
  }, [connect, sendMessage])

  const endCall = useCallback(() => {
    sendMessage({
      type: 'end_call',
    })

    setIsProcessing(true)
  }, [sendMessage])

  useEffect(() => {
    return () => {
      shouldReconnectRef.current = false

      if (reconnectTimeoutRef.current) {
        clearTimeout(
          reconnectTimeoutRef.current
        )
      }

      if (socketRef.current) {
        socketRef.current.close()
      }
    }
  }, [])

  return {
    isConnected,
    isProcessing,
    error,
    connect,
    disconnect,
    sendMessage,
    sendAudio,
    startCall,
    endCall,
  }
}

export default useWebSocket