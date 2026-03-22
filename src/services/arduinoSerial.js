let serialPort = null;
let serialWriter = null;
let serialReader = null;
let keepReading = false;

export async function connectArduinoSerial(onLine) {
  if (!("serial" in navigator)) {
    throw new Error("Web Serial API is not available in this browser.");
  }

  serialPort = await navigator.serial.requestPort();
  await serialPort.open({ baudRate: 115200 });

  const encoder = new TextEncoder();
  serialWriter = {
    async write(text) {
      const writer = serialPort.writable.getWriter();
      try {
        await writer.write(encoder.encode(text));
      } finally {
        writer.releaseLock();
      }
    },
  };

  keepReading = true;

  if (onLine && serialPort.readable) {
    const decoder = new TextDecoder();
    serialReader = (async () => {
      while (serialPort.readable && keepReading) {
        const reader = serialPort.readable.getReader();
        try {
          while (keepReading) {
            const { value, done } = await reader.read();
            if (done) break;
            if (value) {
              const text = decoder.decode(value);
              onLine(text);
            }
          }
        } finally {
          reader.releaseLock();
        }
      }
    })();
  }

  return true;
}

export async function sendArduinoCommand(command) {
  if (!serialWriter) {
    throw new Error("Arduino is not connected.");
  }

  await serialWriter.write(`${command}\n`);
}

export async function disconnectArduinoSerial() {
  keepReading = false;

  try {
    if (serialPort?.readable) {
      await serialPort.close();
    }
  } catch (err) {
    console.error("Serial disconnect error:", err);
  }

  serialPort = null;
  serialWriter = null;
  serialReader = null;
}

export function isArduinoSerialSupported() {
  return "serial" in navigator;
}
