import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';

function GroupStep({ changeOnly }) {
  const [country, setCountry] = useState('');
  const [skill, setSkill] = useState('');
  const [renders, setRenders] = useState(0);
  const [clicks, setClicks] = useState(0);
  function handlers(setValue) {
    const update = event => setValue(event.target.checked ? event.target.value : '');
    return { onChange: update, onInput: changeOnly ? undefined : update,
      onClick: () => setClicks(n => n + 1) };
  }
  return <>
    <fieldset><legend>Country</legend>
      <label><input type="radio" name="country" value="CA" checked={country === 'CA'} {...handlers(setCountry)}/>Canada</label>
      <label><input type="radio" name="country" value="IN" checked={country === 'IN'} {...handlers(setCountry)}/>India</label>
    </fieldset>
    <fieldset><legend>Skills</legend>
      <label><input type="checkbox" name="skills" value="js" checked={skill === 'js'} {...handlers(setSkill)}/>JavaScript</label>
      <label><input type="checkbox" name="skills" value="ts" checked={skill === 'ts'} {...handlers(setSkill)}/>TypeScript</label>
    </fieldset>
    <button type="button" onClick={() => setRenders(n => n + 1)}>Rerender</button>
    <pre>{JSON.stringify({ country, skill, renders, clicks })}</pre>
  </>;
}

function Application() {
  const [step, setStep] = useState(1);
  const [address, setAddress] = useState('');
  const [education, setEducation] = useState('');
  const [submits, setSubmits] = useState(0);
  return <form onSubmit={e => { e.preventDefault(); setSubmits(n => n + 1); }}>
    <h1>Step {step}</h1>
    {step === 1 ? <>
      <label>Street address<textarea autoComplete="street-address" value={address}
        onChange={e => setAddress(e.target.value)}/></label>
      <label>Email<input type="email" value="" onChange={() => {}}/></label>
      <button type="button" onClick={() => setStep(2)}>Next</button>
    </> : step === 2 ? <>
      <label>Education<textarea value={education} onChange={e => setEducation(e.target.value)}/></label>
      <label>Address<input/></label><label>Address<input/></label>
      <label>Graduation year<input type="date"/></label>
      <label>Consent<input type="checkbox"/></label>
      <button type="button" onClick={() => setStep(3)}>Next</button>
    </> : <>
      <GroupStep key={step} changeOnly={step === 4}/>
      {step === 3 && <button type="button" onClick={() => setStep(4)}>Next</button>}
    </>}
    <output>{JSON.stringify({ address, education, submits })}</output>
    <button>Submit</button>
  </form>;
}
createRoot(document.body.appendChild(document.createElement('main'))).render(<Application/>);
