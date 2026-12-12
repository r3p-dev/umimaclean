import { test } from '@japa/runner'
import vine from '@vinejs/vine'
import { messages as englishDefaults } from '@vinejs/vine/defaults'
import '#start/validator'

// Every rule the validators in app/validators use (grep `\.<rule>(`), plus the type checks.
const RULES_IN_USE = [
  'required',
  'string',
  'number',
  'boolean',
  'array',
  'object',
  'enum',
  'in',
  'regex',
  'sameAs',
  'accepted',
  'minLength',
  'maxLength',
  'array.minLength',
  'array.maxLength',
  'min',
  'max',
  'range',
  'positive',
  'nonNegative',
  'withoutDecimals',
  'fixedLength',
  'distinct',
  'date',
]

test.group('Validation messages (NFR-6)', () => {
  test('no rule in use falls back to the English default', ({ assert }) => {
    for (const rule of RULES_IN_USE) {
      const english = englishDefaults[rule as keyof typeof englishDefaults]
      const shown = vine.messagesProvider.getMessage(
        english,
        rule,
        { name: 'x', wildCardPath: 'x', getFieldPath: () => 'x' } as never,
        {}
      )
      assert.notEqual(shown, english, `rule "${rule}" shows the English default`)
    }
  })
})
