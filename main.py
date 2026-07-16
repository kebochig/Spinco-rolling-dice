from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from dice import MAX_SIDES, MIN_SIDES, roll

app = FastAPI()


class RollRequest(BaseModel):
    sides: int = Field(ge=MIN_SIDES, le=MAX_SIDES)


class RollResponse(BaseModel):
    sides: int
    result: int


@app.post("/api/roll", response_model=RollResponse)
def roll_die(request: RollRequest) -> RollResponse:
    return RollResponse(sides=request.sides, result=roll(request.sides))


app.mount("/", StaticFiles(directory="static", html=True), name="static")
