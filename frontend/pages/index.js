import { useEffect, useState } from 'react'

const API_BASE = 'http://localhost:8000'
const STATUS_COLORS = {
  draft: '#bdbdbd',
  community_verified: '#ffeb3b',
  expert_verified: '#8bc34a',
  rejected: '#ef5350',
}
const STATUS_ORDER = ['draft', 'community_verified', 'expert_verified', 'rejected']

export default function Home() {
  const [words, setWords] = useState([])
  const [wordText, setWordText] = useState('')
  const [meaning, setMeaning] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    fetchWords()
  }, [])

  async function fetchWords() {
    setLoading(true)
    try {
      const res = await fetch(`${API_BASE}/words`)
      const data = await res.json()
      setWords(data)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  async function handleAdd(e) {
    e.preventDefault()
    if (!wordText || !meaning) return
    try {
      const res = await fetch(`${API_BASE}/words`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ word_text: wordText, meaning_ru: meaning }),
      })
      if (!res.ok) {
        const err = await res.json()
        alert(err.detail || 'Error')
        return
      }
      setWordText('')
      setMeaning('')
      await fetchWords()
    } catch (err) {
      console.error(err)
    }
  }

  async function changeStatus(id, currentStatus) {
    const idx = STATUS_ORDER.indexOf(currentStatus)
    const next = STATUS_ORDER[(idx + 1) % STATUS_ORDER.length]
    try {
      const res = await fetch(`${API_BASE}/words/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: next }),
      })
      if (!res.ok) {
        const err = await res.json()
        alert(err.detail || 'Error')
        return
      }
      await fetchWords()
    } catch (err) {
      console.error(err)
    }
  }

  return (
    <div style={{ padding: 24, fontFamily: 'Arial, sans-serif', maxWidth: 800, margin: '0 auto' }}>
      <h1>Живой словарь ингушского языка (MVP)</h1>

      <section style={{ marginBottom: 24 }}>
        <h2>Добавить слово</h2>
        <form onSubmit={handleAdd} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input value={wordText} onChange={(e) => setWordText(e.target.value)} placeholder="Слово" />
          <input value={meaning} onChange={(e) => setMeaning(e.target.value)} placeholder="Перевод (рус.)" />
          <button type="submit">Добавить</button>
        </form>
      </section>

      <section>
        <h2>Слова</h2>
        {loading ? (
          <div>Загрузка...</div>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0 }}>
            {words.map((w) => (
              <li key={w.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 8, borderBottom: '1px solid #eee' }}>
                <div style={{ width: 12, height: 12, borderRadius: 6, background: STATUS_COLORS[w.status] || '#ccc' }} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600 }}>{w.word_text}</div>
                  <div style={{ color: '#555' }}>{w.meaning_ru}</div>
                </div>
                <div style={{ minWidth: 160, textAlign: 'right' }}>
                  <span style={{ marginRight: 12, color: '#333' }}>{w.status}</span>
                  <button onClick={() => changeStatus(w.id, w.status)}>Изменить статус</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
