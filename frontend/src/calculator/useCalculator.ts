import { useEffect, useReducer } from 'react'
import { calculate } from '../api/calculate'
import {
  calculatorReducer,
  initialState,
  type CalculatorState,
  type KeyAction,
} from './calculatorReducer'

interface Calculator {
  state: CalculatorState
  pressKey: (key: KeyAction) => void
}

/** Connects the keypad reducer to the API. */
export function useCalculator(): Calculator {
  const [state, dispatch] = useReducer(calculatorReducer, initialState)
  const { inFlight } = state

  // The reducer describes the request and this effect sends it. `inFlight` only
  // changes when a request starts or ends, so each request is sent once.
  useEffect(() => {
    if (inFlight) {
      void calculate(inFlight.request).then(dispatch)
    }
  }, [inFlight])

  return { state, pressKey: dispatch }
}
