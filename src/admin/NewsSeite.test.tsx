import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import NewsSeite from './NewsSeite'

vi.mock('../shared/news/WerkoraNews', () => ({ default: () => <div>news-inhalt</div> }))

describe('NewsSeite', () => {
  it('zeigt am Desktop den Seitentitel', () => {
    render(<NewsSeite compact={false} onNav={() => {}} />)
    expect(screen.getByText('Werkora News')).toBeTruthy()
  })

  it('lässt auf dem Handy den Seitentitel weg — die Mobile-Topbar trägt ihn schon', () => {
    render(<NewsSeite compact onNav={() => {}} />)
    expect(screen.queryByText('Werkora News')).toBeNull()
    expect(screen.getByText('news-inhalt')).toBeTruthy()
  })
})
