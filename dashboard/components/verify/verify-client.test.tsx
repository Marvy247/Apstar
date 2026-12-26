// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { VerifyNotice } from './verify-client'

describe('VerifyNotice', () => {
  it('shows the pre-deployment message when there is no evidence', () => {
    render(<VerifyNotice ok={false} verified={0} total={0} />)
    expect(screen.getByText('Pre-deployment')).toBeTruthy()
  })

  it('shows the passed count when evidence is verified', () => {
    render(<VerifyNotice ok verified={3} total={3} />)
    expect(screen.getByText('3/3 evidence checks passed')).toBeTruthy()
  })
})
