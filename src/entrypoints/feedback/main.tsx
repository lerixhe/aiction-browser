import React from "react"
import ReactDOM from "react-dom/client"

import FeedbackPage from "@/entrypoints/feedback/FeedbackPage"
import { I18nRoot } from "@/shared/i18n/root"

const root = ReactDOM.createRoot(document.getElementById("root")!)
root.render(
  <I18nRoot>
    <FeedbackPage />
  </I18nRoot>
)
