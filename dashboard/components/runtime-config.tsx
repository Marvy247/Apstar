'use client'

import { createContext, useContext } from 'react'

export type DataSource = 'fixture' | 'chain'

const RuntimeConfigContext = createContext<{ dataSource: DataSource }>({ dataSource: 'fixture' })

export function RuntimeConfigProvider({ dataSource, children }: { dataSource: DataSource; children: React.ReactNode }) {
  return <RuntimeConfigContext.Provider value={{ dataSource }}>{children}</RuntimeConfigContext.Provider>
}

/** Server-derived data source, so the banner matches what the pages actually read. */
export function useDataSource(): DataSource {
  return useContext(RuntimeConfigContext).dataSource
}
