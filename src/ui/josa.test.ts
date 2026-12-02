import { describe, expect, it } from 'vitest'
import names from '../data/names.json'
import { josa, resolveParticles } from './josa'

const BATCHIM = new Set([
  'Aileen', 'Aldon', 'Ansel', 'Anwen', 'Arlen', 'Baldwin', 'Bastian', 'Bertram', 'Bram', 'Brennan',
  'Brynn', 'Callum', 'Cassian', 'Corin', 'Crispin', 'Cyril', 'Darian', 'Delphine', 'Doran', 'Duncan',
  'Eamon', 'Ewan', 'Farlan', 'Florian', 'Galien', 'Goran', 'Gwen', 'Hadrian', 'Halden', 'Harlan',
  'Irene', 'Jessamine', 'Joren', 'Julian', 'Kael', 'Lucan', 'Mabel', 'Maren', 'Mirabel', 'Nadine',
  'Orin', 'Pascal', 'Perrin', 'Quentin', 'Rowan', 'Sable', 'Soren', 'Stefan', 'Sybil', 'Taran',
  'Theron', 'Torin', 'Tristan', 'Valen', 'Venn', 'Vivian', 'Wystan', 'Yoren', 'Adele', 'Adrian',
  'Abel', 'Anselm', 'Augustin', 'Axel', 'Basil', 'Bjorn', 'Bowen', 'Caspian', 'Dain', 'Dalton',
  'Damon', 'Declan', 'Dorian', 'Drystan', 'Egon', 'Erwin', 'Finnian', 'Gideon', 'Godwin', 'Griffin',
  'Hakon', 'Ingram', 'Kellan', 'Lionel', 'Lorcan', 'Malcolm', 'Maxim', 'Niall', 'Oberon', 'Octavian',
  'Oswin', 'Owain', 'Pelham', 'Percival', 'Quill', 'Sebastian', 'Sorrel', 'Stellan', 'Sven', 'Tarquin',
  'Thorne', 'Urien', 'Valerian', 'Wendel', 'Wilhelm', 'Wolfram', 'Cillian', 'Dariel', 'Edwyn', 'Fabian',
  'Ilan', 'Kestrel', 'Neville', 'Pell', 'Quinlan', 'Severin', 'Camille', 'Elowen', 'Emmeline', 'Estelle',
  'Evangeline', 'Giselle', 'Hazel', 'Imogen', 'Josephine', 'Karin', 'Lucille', 'Madeleine', 'Marisol', 'Morwen',
  'Nell', 'Odile', 'Sabine', 'Tamsin', 'Ottoline', 'Wren', 'Jorunn', 'Liesel', 'Maribel', 'Oriel',
  'Rhiannon', 'Ysabel', 'Brielle', 'Merrin', 'Saffron', 'Achim', 'Aiden', 'Anton', 'Ashton', 'Athol',
  'Beren', 'Borin', 'Cadell', 'Calvin', 'Caelan', 'Corwin', 'Dagfinn', 'Dorin', 'Dunstan', 'Edwin',
  'Elden', 'Emil', 'Fynn', 'Gawain', 'Gilian', 'Gorm', 'Hamlin', 'Hartwin', 'Hilarion', 'Jem',
  'Joachim', 'Lachlan', 'Lorne', 'Marten', 'Maurin', 'Morgan', 'Nathaniel', 'Nevin', 'Odell', 'Orrin',
  'Osborn', 'Paulin', 'Peregrine', 'Quillon', 'Raban', 'Raoul', 'Ravel', 'Rivan', 'Saxon', 'Selwyn',
  'Simeon', 'Sullivan', 'Thane', 'Torben', 'Urban', 'Varian', 'Vespian', 'Warin', 'Wynn', 'Zoltan',
  'Arden', 'Cael', 'Dorrin', 'Elwin', 'Hale', 'Iven', 'Lorin', 'Abigail', 'Amabel', 'Apolline',
  'Arwen', 'Aveline', 'Beryl', 'Christabel', 'Clementine', 'Evelyn', 'Fern', 'Gudrun', 'Halcyon', 'Jolene',
  'Linden', 'Merewyn', 'Rosaline', 'Sloane', 'Wynne', 'Dorine', 'Eilwen', 'Lune', 'Olwen', 'Rhoswen',
  'Aldwin', 'Berwin', 'Cyprian', 'Denholm', 'Eldwin', 'Galen', 'Hallam', 'Kenelm', 'Lucian', 'Mabon',
  'Morven', 'Norwin', 'Odhran', 'Pellam', 'Talon', 'Thurstan', 'Corvin', 'Dagan', 'Eskil', 'Amberlyn',
  'Ashling', 'Aubrielle', 'Avalon', 'Bronwen', 'Celandine', 'Ceridwen', 'Eirwen', 'Gwendolyn', 'Isolene', 'Jessalyn',
  'Kirsten', 'Liadan', 'Maelle', 'Morrigan', 'Rozenn', 'Seren', 'Tamsyn', 'Fenwyn',
])

describe('Korean particles', () => {
  it('picks the particle from the last hangul batchim', () => {
    expect(josa('영웅', '이')).toBe('영웅이')
    expect(josa('전사', '이')).toBe('전사가')
    expect(josa('영웅', '은')).toBe('영웅은')
    expect(josa('전사', '은')).toBe('전사는')
    expect(josa('영웅', '을')).toBe('영웅을')
    expect(josa('전사', '을')).toBe('전사를')
    expect(josa('영웅', '과')).toBe('영웅과')
    expect(josa('전사', '과')).toBe('전사와')
  })

  it('reads a Latin ending the way Korean does', () => {
    expect(josa('Kael', '이')).toBe('Kael이')
    expect(josa('Brynn', '이')).toBe('Brynn이')
    expect(josa('Ingrid', '이')).toBe('Ingrid가')
    expect(josa('Adele', '이')).toBe('Adele이')
    expect(josa('Nadine', '이')).toBe('Nadine이')
    expect(josa('Henrik', '이')).toBe('Henrik가')
    expect(josa('Roland', '이')).toBe('Roland가')
    expect(josa('Walter', '이')).toBe('Walter가')
    expect(josa('Edith', '이')).toBe('Edith가')
    expect(josa('Olga', '이')).toBe('Olga가')
    expect(josa('Esme', '이')).toBe('Esme가')
    expect(josa('Selene', '이')).toBe('Selene가')
    expect(josa('Evadne', '이')).toBe('Evadne가')
    expect(josa('Mara', '을')).toBe('Mara를')
    expect(josa('Mara', '이')).toBe('Mara가')
  })

  it('uses the same batchim for the other pairs', () => {
    expect(josa('Kael', '은')).toBe('Kael은')
    expect(josa('Henrik', '은')).toBe('Henrik는')
    expect(josa('Nadine', '을')).toBe('Nadine을')
    expect(josa('Olga', '을')).toBe('Olga를')
    expect(josa('Brynn', '과')).toBe('Brynn과')
    expect(josa('Walter', '과')).toBe('Walter와')
  })

  it('classifies every fantasy name', () => {
    const all = [...names.male, ...names.female]
    expect(new Set(all).size).toBe(all.length)
    for (const name of all) {
      const particle = BATCHIM.has(name) ? '이' : '가'
      expect(josa(name, '이')).toBe(`${name}${particle}`)
    }
    for (const name of BATCHIM) expect(all).toContain(name)
  })

  it('settles particles written for any name', () => {
    expect(resolveParticles('Lydia이(가) 새 기술을 배울 수 있다')).toBe('Lydia가 새 기술을 배울 수 있다')
    expect(resolveParticles('Rowan이(가) 찾아왔다')).toBe('Rowan이 찾아왔다')
    expect(resolveParticles('칭호 「불굴」을(를) 얻었다')).toBe('칭호 「불굴」을 얻었다')
    expect(resolveParticles('칭호 「용사」을(를) 얻었다')).toBe('칭호 「용사」를 얻었다')
    expect(resolveParticles('Kael와(과) 결혼했다')).toBe('Kael과 결혼했다')
    expect(resolveParticles('도토리 숲을(를) 처음')).toBe('도토리 숲을 처음')
    expect(resolveParticles('이미 정해진 문장')).toBe('이미 정해진 문장')
    expect(resolveParticles('수호기사(으)로 승급했다')).toBe('수호기사로 승급했다')
    expect(resolveParticles('대사제단(으)로')).toBe('대사제단으로')
    expect(resolveParticles('마을(으)로')).toBe('마을로')
  })
})
