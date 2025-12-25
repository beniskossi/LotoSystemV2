"use client"

import { Component, type ErrorInfo, type ReactNode } from "react"
import { getUserFriendlyError } from "../../utils/errorHandler"

interface Props {
  children?: ReactNode
}

interface State {
  hasError: boolean
  error: Error | null
}

export class GlobalErrorBoundary extends Component<Props, State> {
  public override state: State = {
    hasError: false,
    error: null,
  }

  constructor(props: Props) {
    super(props)
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  public override componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Erreur critique Nexus interceptée :", error, errorInfo)
  }

  /**
   * FIX: Fixed handleReload and render to correctly access setState and props via Component inheritance
   */
  private handleReload = () => {
    this.setState({ hasError: false, error: null })
    window.location.reload()
  }

  public override render() {
    const { hasError, error } = this.state
    const { children } = this.props

    if (hasError) {
      const msg = getUserFriendlyError(error)
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-900 p-4 font-sans safe-top safe-bottom">
          <div className="bg-white dark:bg-gray-800 p-10 rounded-[3rem] shadow-2xl max-w-lg w-full text-center border border-gray-700 relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-indigo-500 to-purple-500"></div>
            <div className="w-20 h-20 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-6 text-4xl shadow-lg border border-red-500/20">
              🧩
            </div>
            <h2 className="text-2xl font-black text-white mb-3 tracking-tighter">Collision Structurelle</h2>
            <p className="text-gray-400 mb-6 text-sm font-medium">Une anomalie non-déterministe a été isolée.</p>
            <div className="bg-red-900/10 border border-red-900/30 p-5 rounded-2xl mb-8">
              <p className="text-red-400 font-bold text-sm leading-relaxed italic">"{msg}"</p>
            </div>
            <button
              onClick={this.handleReload}
              className="w-full py-4 bg-indigo-600 text-white font-black rounded-2xl transition-all shadow-xl shadow-indigo-600/20 active:scale-95 uppercase tracking-[0.2em] text-xs"
            >
              Réinitialiser l'Infrastructure
            </button>
          </div>
        </div>
      )
    }
    return children
  }
}
