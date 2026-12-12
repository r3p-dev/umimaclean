import type { decoratorsCollection } from '@japa/browser-client'

type BrowserContext = Parameters<
  NonNullable<Parameters<typeof decoratorsCollection.register>[0]['context']>
>[0]

// Every Content Security Policy violation seen in the browser during the current test (D140).
export const cspViolations: string[] = []
// React's hydration and HTML-nesting errors (`<p>` inside `<p>`, server and client markup that
// differ), which leave the page rendered wrong without failing anything else.
export const reactErrors: string[] = []

const REACT_ERROR = /hydrat|cannot be a descendant of|cannot contain a nested|cannot be a child of/i

export function recordPageProblems(context: BrowserContext) {
  void context.exposeBinding('reportCspViolation', (_source, text: string) => {
    cspViolations.push(text)
  })
  // Runs in the page, so it is given as source text rather than as a Node function.
  void context.addInitScript({
    content: `document.addEventListener('securitypolicyviolation', (event) => {
      window.reportCspViolation(event.effectiveDirective + ' blocked ' + event.blockedURI + ' on ' + event.documentURI)
    })`,
  })
  context.on('console', (message) => {
    // Workers and blocked inline code also report CSP violations through the console.
    if (message.text().includes('Content Security Policy')) {
      cspViolations.push(message.text())
    } else if (message.type() === 'error' && REACT_ERROR.test(message.text())) {
      reactErrors.push(message.text())
    }
  })
}

export function failOnPageProblems() {
  cspViolations.length = 0
  reactErrors.length = 0
  return () => {
    const problems = [
      ...cspViolations.map((text) => `CSP: ${text}`),
      ...reactErrors.map((text) => `React: ${text}`),
    ]
    if (problems.length > 0) {
      throw new Error(`Problems in the browser:\n${problems.join('\n')}`)
    }
  }
}
