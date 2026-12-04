import { createContext, useContext } from 'react'

/** Dentro de una sección con pestañas, cada página interna no repite su título: solo muestra sus acciones. */
export const EmbebidoCtx = createContext(false)
export const useEmbebido = () => useContext(EmbebidoCtx)
