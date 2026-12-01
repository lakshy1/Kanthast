import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { initNative } from './native'
import { startLiquid } from './utils/liquid'
import { startSlidingTabs } from './utils/slideTabs'
import { BrowserRouter } from "react-router"
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { HelmetProvider } from "react-helmet-async";

initNative()
startLiquid()
startSlidingTabs()

createRoot(document.getElementById('root')).render(
  <HelmetProvider>
  <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, "")}>
    <App />
    <ToastContainer
      position="top-right"
      autoClose={2600}
      newestOnTop
      closeOnClick
      pauseOnHover
      theme="light"
    />
  </BrowserRouter>
  </HelmetProvider>
)
