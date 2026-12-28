import { describe, expect, it } from 'vitest'
// @ts-expect-error a plain script without types
import { nextVersion, stampNotes, withVersion } from '../tools/release.mjs'

const gradle = 'versionCode 4\n        versionName "1.2.3"'

describe('release versions', () => {
  it('raises the build by one and the name by the step asked for', () => {
    expect(nextVersion(gradle, 'patch')).toEqual({ name: '1.2.4', code: 5 })
    expect(nextVersion(gradle, 'minor')).toEqual({ name: '1.3.0', code: 5 })
    expect(nextVersion(gradle, 'major')).toEqual({ name: '2.0.0', code: 5 })
    expect(nextVersion('versionCode 1 versionName "1.0"', 'patch')).toEqual({ name: '1.0.1', code: 2 })
    expect(nextVersion(gradle, 'minor', 9)).toEqual({ name: '1.3.0', code: 10 })
    expect(nextVersion(gradle, 'minor', 2).code).toBe(5)
    expect(() => nextVersion(gradle, 'minor', NaN)).toThrow('버전 번호')
    expect(() => nextVersion(gradle, undefined)).toThrow()
    expect(withVersion(gradle, { name: '1.2.4', code: 5 })).toBe('versionCode 5\n        versionName "1.2.4"')
  })

  it('moves the waiting notes under the new version and keeps the older ones', () => {
    const text = '머리말\n\n[다음 버전]\n- 새 던전\n- 버그 수정\n\n\n[1.0] 빌드 1 · 2026-12-13\n- 첫 버전\n'
    const next = stampNotes(text, { name: '1.0.1', code: 2 }, '2026-12-20', 'a.aab')
    expect(next).toBe('머리말\n\n[다음 버전]\n- (아직 없음)\n\n\n[1.0.1] 빌드 2 · 2026-12-20\n파일: a.aab\n\n- 새 던전\n- 버그 수정\n\n\n[1.0] 빌드 1 · 2026-12-13\n- 첫 버전\n')
    expect(() => stampNotes(next, { name: '1.0.2', code: 3 }, '2026-12-21', 'b.aab')).toThrow('바뀐 내용')
  })
})
