import React from "react"
import ReactDOM from "react-dom/client"

import Welcome from "@/entrypoints/welcome/Welcome"
import { I18nRoot } from "@/shared/i18n/root"

const root = ReactDOM.createRoot(document.getElementById("root")!)
root.render(
  <I18nRoot>
    <Welcome />
  </I18nRoot>
)
