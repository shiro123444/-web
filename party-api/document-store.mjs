import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const baseDir = fileURLToPath(new URL('./.runtime', import.meta.url))
const uploadsDir = path.join(baseDir, 'uploads', 'documents')
const storagePath = path.join(baseDir, 'documents.json')

function ensureStorage() {
  if (!fs.existsSync(baseDir)) {
    fs.mkdirSync(baseDir, { recursive: true })
  }
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true })
  }
  if (!fs.existsSync(storagePath)) {
    fs.writeFileSync(storagePath, JSON.stringify({ documents: [] }, null, 2))
  }
}

function safeRead() {
  ensureStorage()
  try {
    return JSON.parse(fs.readFileSync(storagePath, 'utf8'))
  } catch {
    return { documents: [] }
  }
}

function safeWrite(payload) {
  ensureStorage()
  fs.writeFileSync(storagePath, JSON.stringify(payload, null, 2))
}

export class DocumentStore {
  createDocument(document) {
    const data = safeRead()
    data.documents.unshift(document)
    safeWrite(data)
    return document
  }

  updateDocument(id, patch) {
    const data = safeRead()
    const target = data.documents.find((item) => item.id === id)
    if (!target) return null
    Object.assign(target, patch, { updatedAt: new Date().toISOString() })
    safeWrite(data)
    return target
  }

  getDocument(id) {
    const data = safeRead()
    return data.documents.find((item) => item.id === id) || null
  }

  listDocuments() {
    const data = safeRead()
    return data.documents
  }

  deleteDocument(id) {
    const data = safeRead()
    const next = data.documents.filter((item) => item.id !== id)
    const removed = data.documents.find((item) => item.id === id) || null
    data.documents = next
    safeWrite(data)
    return removed
  }
}

export function getDocumentUploadsDir() {
  ensureStorage()
  return uploadsDir
}

export const documentStore = new DocumentStore()
