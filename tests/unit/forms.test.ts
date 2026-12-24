import { expect, it } from 'vitest';
import { classify } from '../../src/forms/match';
import { edits, formProposal } from '../../src/forms/messages';
import { groupMatch } from '../../src/forms/groups';

it('requires matching group names and a narrowly supported legend', () => {
  expect(groupMatch('radio','country','Country')?.key).toBe('Country');
  expect(groupMatch('checkbox','skills[]','Technical skills')?.key).toBe('Skills');
  expect(groupMatch('checkbox','consent','Skills')).toBeUndefined();
  expect(groupMatch('checkbox','skills','Marketing consent')).toBeUndefined();
  expect(groupMatch('radio','city','Country')).toBeUndefined();
  expect(groupMatch('checkbox','country','Country')).toBeUndefined();
});

it('requires compatible address and graduation controls and rejects conflicting hints', () => {
  expect(classify('text','address-line1',['Address line 1'],[], '')?.key).toBe('Address line 1');
  expect(classify('text','postal-code',['ZIP code'],['postalCode'], '')?.key).toBe('Postal code');
  expect(classify('select-one','country',['Country'],[], '')?.key).toBe('Country');
  expect(classify('date','',['Graduation date'],[], '')?.key).toBe('Graduation date');
  expect(classify('text','postal-code',['Security code'],[], '')).toBeUndefined();
  expect(classify('text','postal-code',['City'],[], '')).toBeUndefined();
  expect(classify('text','email',['Email'],['postalcode'], '')).toBeUndefined();
  expect(classify('date','',['Date of birth'],['graduationDate'], '')).toBeUndefined();
  expect(classify('text','',['Graduation date'],[], '')).toBeUndefined();
  expect(classify('select-multiple','country',['Country'],[], '')).toBeUndefined();
  expect(classify('select-one','',['Education'],[], '')).toBeUndefined();
});

it('matches whole entries without guessing address components or education dates', () => {
  expect(classify('textarea','street-address',[],[], '')?.key).toBe('Address');
  expect(classify('textarea','',['Education history'],[], '')?.key).toBe('Education');
  expect(classify('text','',['Graduation year'],['education'], '')).toBeUndefined();
  expect(classify('text','address-line1',['Address'],[], '')).toBeUndefined();
  expect(classify('text','',['Address'],[], 'Billing')).toBeUndefined();
  expect(classify('textarea','',['Email'],[], '')).toBeUndefined();
  const entry = { token: crypto.randomUUID(), key: 'Address', reason: 'Label', value: 'Street\nUnit' };
  expect(edits.safeParse([entry]).success).toBe(true);
  expect(edits.safeParse([{ ...entry, key: 'Email' }]).success).toBe(false);
  expect(edits.safeParse([{ ...entry, value: 'a'.repeat(8001) }]).success).toBe(false);
});

it('prefers compatible autocomplete and keeps hint-only matches distinct', () => {
  expect(classify('text','name',['Name'],[], '')).toEqual({ key: 'Full name', reason: 'Autocomplete' });
  expect(classify('email','',['Email address'],[], '')?.reason).toBe('Label');
  expect(classify('text','',[],['phoneNumber'], '')?.reason).toBe('Field hint');
});
it('excludes unknown, conflicting and sensitive evidence', () => {
  for (const token of ['one-time-code','cc-name','current-password','username','off','given-name'])
    expect(classify('text',token,['Full name'],[], '')).toBeUndefined();
  for (const context of ['Payment','verification code','Emergency contact','password','OTP'])
    expect(classify('email','email',['Email'],[],context)).toBeUndefined();
  expect(classify('tel','email',['Email'],[], '')).toBeUndefined();
  expect(classify('text','',['Full name'],['email'], '')).toBeUndefined();
  expect(classify('password','email',[],[], '')).toBeUndefined();
  expect(classify('text','',['Other'],[], '')).toBeUndefined();
});
it('rejects values in proposals and repeated or oversized edits', () => {
  const field = { token: crypto.randomUUID(), key: 'Email', reason: 'Label', value: 'example@example.test' };
  expect(formProposal.safeParse({ type: 'vault.form', fields: [field] }).success).toBe(false);
  expect(edits.safeParse([field,field]).success).toBe(false);
  expect(edits.safeParse([{ ...field, value: 'a'.repeat(255) }]).success).toBe(false);
});
