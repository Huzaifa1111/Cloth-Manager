const { app, BrowserWindow, ipcMain } = require('electron')
const path = require('path')
const { spawn } = require('child_process')
const net = require('net')

let mainWindow
let flaskProcess
let splashWindow

// Detect if running in development or production
const isDev = !app.isPackaged

function createSplashWindow() {
  splashWindow = new BrowserWindow({
    width: 400,
    height: 300,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    resizable: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  })

  splashWindow.loadURL(`data:text/html;charset=utf-8,
    <html>
      <head>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body {
            display: flex; align-items: center; justify-content: center;
            height: 100vh; font-family: 'Segoe UI', sans-serif;
            background: linear-gradient(135deg, %23667eea 0%25, %23764ba2 100%25);
            border-radius: 16px; color: white;
            -webkit-app-region: drag;
          }
          .container { text-align: center; }
          h1 { font-size: 28px; margin-bottom: 8px; font-weight: 700; }
          p { font-size: 14px; opacity: 0.9; margin-bottom: 24px; }
          .loader {
            width: 40px; height: 40px; margin: 0 auto;
            border: 4px solid rgba(255,255,255,0.3);
            border-top: 4px solid white;
            border-radius: 50%;
            animation: spin 1s linear infinite;
          }
          @keyframes spin { to { transform: rotate(360deg); } }
          .status { margin-top: 16px; font-size: 12px; opacity: 0.7; }
        </style>
      </head>
      <body>
        <div class="container">
          <h1>Cloth Manager</h1>
          <p>Starting application...</p>
          <div class="loader"></div>
          <div class="status">Loading backend server</div>
        </div>
      </body>
    </html>
  `)
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 850,
    minWidth: 900,
    minHeight: 650,
    show: false,
    title: 'Cloth Manager',
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
      preload: path.join(__dirname, 'preload.js')
    }
  })

  // Load the app
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173')
    mainWindow.webContents.openDevTools()
  } else {
    mainWindow.loadFile(path.join(__dirname, 'dist', 'index.html'))
  }

  mainWindow.once('ready-to-show', () => {
    if (splashWindow) {
      splashWindow.close()
      splashWindow = null
    }
    mainWindow.show()
    mainWindow.focus()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

function getBackendExePath() {
  if (isDev) {
    // In dev, use the PyInstaller output directly
    return path.join(__dirname, '..', 'backend', 'dist', 'cloth-manager-server', 'cloth-manager-server.exe')
  } else {
    // In production, the backend is bundled as an extraResource
    return path.join(process.resourcesPath, 'backend-server', 'cloth-manager-server.exe')
  }
}

function getBackendCwd() {
  if (isDev) {
    return path.join(__dirname, '..', 'backend', 'dist', 'cloth-manager-server')
  } else {
    return path.join(process.resourcesPath, 'backend-server')
  }
}

function waitForPort(port, host, timeout) {
  return new Promise((resolve, reject) => {
    const startTime = Date.now()

    function tryConnect() {
      const socket = new net.Socket()

      socket.setTimeout(1000)
      socket.once('connect', () => {
        socket.destroy()
        resolve()
      })
      socket.once('error', () => {
        socket.destroy()
        if (Date.now() - startTime >= timeout) {
          reject(new Error(`Timeout waiting for ${host}:${port}`))
        } else {
          setTimeout(tryConnect, 500)
        }
      })
      socket.once('timeout', () => {
        socket.destroy()
        if (Date.now() - startTime >= timeout) {
          reject(new Error(`Timeout waiting for ${host}:${port}`))
        } else {
          setTimeout(tryConnect, 500)
        }
      })

      socket.connect(port, host)
    }

    tryConnect()
  })
}

function startFlaskServer() {
  return new Promise((resolve, reject) => {
    let serverExe
    let serverCwd

    if (isDev) {
      // In development, use python directly for hot reload
      const pythonCmd = process.platform === 'win32' ? 'python' : 'python3'
      const backendPath = path.join(__dirname, '..', 'backend')
      const appFile = path.join(backendPath, 'app.py')

      console.log('Dev mode: Starting Flask with Python...')
      console.log('Python:', pythonCmd)
      console.log('App file:', appFile)

      flaskProcess = spawn(pythonCmd, [appFile], {
        cwd: backendPath,
        shell: process.platform === 'win32',
        stdio: ['pipe', 'pipe', 'pipe']
      })
    } else {
      // In production, use the bundled exe
      serverExe = getBackendExePath()
      serverCwd = getBackendCwd()

      console.log('Production mode: Starting bundled backend...')
      console.log('Server exe:', serverExe)
      console.log('Server cwd:', serverCwd)

      flaskProcess = spawn(serverExe, [], {
        cwd: serverCwd,
        stdio: ['pipe', 'pipe', 'pipe']
      })
    }

    flaskProcess.stdout.on('data', (data) => {
      console.log(`Flask: ${data.toString().trim()}`)
    })

    flaskProcess.stderr.on('data', (data) => {
      console.log(`Flask: ${data.toString().trim()}`)
    })

    flaskProcess.on('error', (err) => {
      console.error('Failed to start Flask server:', err)
      reject(err)
    })

    flaskProcess.on('exit', (code, signal) => {
      console.log(`Flask server exited with code ${code}, signal ${signal}`)
      flaskProcess = null
    })

    // Wait for Flask to be ready on port 5000
    waitForPort(5000, '127.0.0.1', 30000)
      .then(() => {
        console.log('Flask server is ready on port 5000')
        resolve()
      })
      .catch((err) => {
        console.error('Flask server did not start in time:', err)
        reject(err)
      })
  })
}

function stopFlaskServer() {
  if (flaskProcess) {
    console.log('Stopping Flask server...')
    if (process.platform === 'win32') {
      // On Windows, use taskkill to ensure child processes are also killed
      spawn('taskkill', ['/pid', flaskProcess.pid.toString(), '/f', '/t'], { shell: true })
    } else {
      flaskProcess.kill('SIGTERM')
    }
    flaskProcess = null
    console.log('Flask server stopped')
  }
}

// App lifecycle
app.whenReady().then(async () => {
  createSplashWindow()

  // Start Flask server asynchronously in the background so it doesn't block the UI launch
  startFlaskServer().catch((err) => {
    console.error('Failed to start backend:', err)
  })

  // Open the main window immediately
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  stopFlaskServer()
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('before-quit', () => {
  stopFlaskServer()
})

app.on('will-quit', () => {
  stopFlaskServer()
})

// IPC handlers
ipcMain.handle('get-app-version', () => {
  return app.getVersion()
})

ipcMain.handle('get-platform', () => {
  return process.platform
})

ipcMain.handle('get-is-dev', () => {
  return isDev
})
